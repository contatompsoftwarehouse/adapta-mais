"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatActivity } from "@/core/domain/format-activity";
import { getProfile } from "@/core/profiles";
import { AdaptApiError, requestAdaptation } from "@/client/adapt-api";
import type { AdaptRequest, AdaptResult } from "@/client/adapt-api";
import type { AdaptedActivity } from "@/core/domain/activity";

export type AdaptState =
  { readonly status: "idle" } | { readonly status: "loading" } | ReadyActivity;

interface ReadyActivity {
  readonly status: "success";
  readonly result: AdaptResult;
  readonly original: string;
  readonly reviewed: boolean;
  readonly fallbackMessage?: string;
  readonly retrying?: boolean;
}

type FormatRequest = Pick<AdaptRequest, "text" | "profileId">;

function formatLocally({ text, profileId }: FormatRequest): ReadyActivity {
  return {
    status: "success",
    original: text,
    reviewed: true,
    result: {
      activity: formatActivity(text),
      profile: getProfile(profileId),
      formattedOnly: true,
    },
  };
}

export function useAdaptActivity() {
  const [state, setState] = useState<AdaptState>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const adapt = useCallback(async (request: AdaptRequest, previous?: ReadyActivity) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setState(previous ? { ...previous, retrying: true } : { status: "loading" });

    try {
      const result = await requestAdaptation(request, controller.signal);
      if (!controller.signal.aborted)
        setState({ status: "success", result, original: request.text, reviewed: false });
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({
        ...(previous ?? formatLocally(request)),
        retrying: false,
        fallbackMessage:
          error instanceof AdaptApiError
            ? error.message
            : "Não foi possível obter uma resposta da IA.",
      });
    }
  }, []);

  function format(request: FormatRequest) {
    controllerRef.current?.abort();
    setState(formatLocally(request));
  }

  function retry() {
    if (state.status !== "success" || !state.fallbackMessage || state.retrying) return;
    void adapt(
      {
        text: state.original,
        profileId: state.result.profile.id,
        confirmedNoPersonalData: true,
      },
      state,
    );
  }

  function reset() {
    controllerRef.current?.abort();
    setState({ status: "idle" });
  }

  function updateActivity(activity: AdaptedActivity) {
    setState((current) =>
      current.status === "success"
        ? {
            ...current,
            result: { ...current.result, activity },
            reviewed: Boolean(current.result.formattedOnly),
          }
        : current,
    );
  }

  function setReviewed(reviewed: boolean) {
    setState((current) =>
      current.status === "success" ? { ...current, reviewed } : current,
    );
  }

  return { state, adapt, format, retry, reset, updateActivity, setReviewed };
}
