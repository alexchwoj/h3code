import { useAtomValue } from "@effect/atom-react";
import { formatResetsIn } from "@h3tools/shared/usageLimitsCopy";
import { Link } from "@tanstack/react-router";
import * as Schema from "effect/Schema";
import { T, useGT, useMessages } from "gt-react";
import { ArrowRightIcon, ChevronRightIcon, GaugeIcon } from "lucide-react";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useNowMinute } from "../../hooks/useNowMinute";
import { usePrimarySettings } from "../../hooks/useSettings";
import { cn } from "../../lib/utils";
import { environmentPresentations } from "../../state/presentation";
import { formatUpcomingTimestamp } from "../../timestampFormat";
import { providerClients } from "../settings/providerDriverMeta";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../ui/collapsible";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { ProviderInstanceIcon } from "./ProviderInstanceIcon";
import { ThreadDetailsControl } from "./ThreadDetailsControl";
import { ThreadDetailsSection } from "./ThreadDetailsSection";
import {
  THREAD_DETAILS_PANEL_CHEVRON_CLASS,
  THREAD_DETAILS_PANEL_ICON_CLASS,
  THREAD_DETAILS_PANEL_LABEL_CLASS,
} from "./threadDetailsPanelStyles";
import {
  type LimitTone,
  type ProviderLimitSummary,
  type ProviderLimitWindow,
  providerLimitSummaries,
  worstTone,
} from "./UsageLimitsIndicator.logic";

const TONE_TEXT: Record<LimitTone, string> = {
  normal: "text-foreground/80",
  warning: "text-warning-foreground",
  error: "text-error-foreground",
};

const TONE_FILL: Record<LimitTone, string> = {
  normal: "bg-foreground/80",
  warning: "bg-warning",
  error: "bg-error",
};

function providerLabel(driver: ProviderLimitSummary["driver"]): string {
  return providerClients.get(driver)?.label ?? String(driver);
}

function ProviderLogo({ driver }: { readonly driver: ProviderLimitSummary["driver"] }) {
  return (
    <ProviderInstanceIcon
      driverKind={driver}
      displayName={providerLabel(driver)}
      showBadge={false}
      className="size-3.5"
      iconClassName="size-3.5"
    />
  );
}

/** Every signed-in provider's limits, collapsible to one line of each provider's tightest window. */
export function ThreadDetailsProviderLimits() {
  const presentations = useAtomValue(environmentPresentations.presentationsWithProvidersAtom);
  const [open, setOpen] = useLocalStorage(
    "h3code:thread-details-provider-limits-open",
    true,
    Schema.Boolean,
  );
  const gt = useGT();
  const summaries = providerLimitSummaries(presentations);
  if (summaries.length === 0) return null;
  const tone = worstTone(summaries);

  return (
    <ThreadDetailsSection
      headingId="thread-details-provider-limits-heading"
      title={gt("Provider limits")}
      showHeading={false}
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger
          aria-label={gt("Provider limits")}
          render={<ThreadDetailsControl className="group/limits" />}
        >
          {/* Collapsed, the row is only each provider's logo and its tightest window. */}
          {open ? (
            <>
              <GaugeIcon
                aria-hidden
                className={cn(
                  THREAD_DETAILS_PANEL_ICON_CLASS,
                  tone !== "normal" && TONE_TEXT[tone],
                )}
              />
              <span className={cn("shrink-0", THREAD_DETAILS_PANEL_LABEL_CLASS)}>
                <T>Provider limits</T>
              </span>
            </>
          ) : (
            <span
              aria-hidden
              className="flex min-w-0 items-center gap-3 overflow-hidden text-xs tabular-nums"
            >
              {summaries.map((summary) => (
                <span key={summary.driver} className="inline-flex shrink-0 items-center gap-1">
                  <ProviderLogo driver={summary.driver} />
                  <span className={TONE_TEXT[summary.tightest.tone]}>
                    {summary.tightest.remainingPercent}%
                  </span>
                </span>
              ))}
            </span>
          )}
          <ChevronRightIcon
            aria-hidden
            className={cn(
              THREAD_DETAILS_PANEL_CHEVRON_CLASS,
              "ms-auto",
              "transition-transform duration-150 group-data-panel-open/limits:rotate-90 motion-reduce:transition-none",
            )}
          />
        </CollapsibleTrigger>
        <CollapsiblePanel>
          {/* One grid for every provider, so all bars start and end at the same columns. */}
          <div className="grid grid-cols-[auto_minmax(3rem,1fr)_auto] gap-x-3 pt-1 text-xs">
            {summaries.map((summary) => (
              <ProviderGroup key={summary.driver} summary={summary} />
            ))}
            <Link
              to="/usage"
              className="col-span-3 mt-1 flex h-6 items-center gap-1 justify-self-start rounded-lg px-2.5 text-muted-foreground text-xs outline-none hover:bg-black/[0.035] hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring dark:hover:bg-white/[0.08]"
            >
              <T>Open usage</T>
              <ArrowRightIcon aria-hidden className="size-3" />
            </Link>
          </div>
        </CollapsiblePanel>
      </Collapsible>
    </ThreadDetailsSection>
  );
}

function ProviderGroup({ summary }: { readonly summary: ProviderLimitSummary }) {
  const gt = useGT();
  const provider = providerLabel(summary.driver);
  return (
    <section aria-label={provider} className="col-span-3 grid grid-cols-subgrid not-first:mt-1.5">
      <h4 className="col-span-3 flex h-6 items-center gap-1.5 px-2.5 text-2xs font-medium text-muted-foreground">
        <ProviderLogo driver={summary.driver} />
        <span className="truncate">
          {summary.accountCount > 1
            ? gt(
                "{count, plural, one {{provider} · {count} account} other {{provider} · {count} accounts}}",
                { provider, count: summary.accountCount },
              )
            : provider}
        </span>
      </h4>
      {summary.windows.map((window) => (
        <WindowRow key={window.key} window={window} />
      ))}
    </section>
  );
}

function WindowRow({ window }: { readonly window: ProviderLimitWindow }) {
  const gt = useGT();
  const m = useMessages();
  const timestampFormat = usePrimarySettings((settings) => settings.timestampFormat);
  const nowMinute = useNowMinute();
  const now = Date.parse(`${nowMinute}:00Z`);
  const reset = window.nextReset;
  const resetsIn = reset ? formatResetsIn(reset, now, m) : null;
  const resetsAt = reset?.resetsAt
    ? formatUpcomingTimestamp(reset.resetsAt, timestampFormat, now, undefined, m)
    : null;
  const left = window.remainingPercent;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div
            tabIndex={0}
            aria-label={gt("{label}: {left}% left", { label: window.label, left })}
            className="col-span-3 grid h-6 cursor-default grid-cols-subgrid items-center rounded-lg px-2.5 outline-none hover:bg-black/[0.035] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-popup-open:bg-black/[0.035] dark:hover:bg-white/[0.08] dark:data-popup-open:bg-white/[0.08]"
          />
        }
      >
        <span className="max-w-28 truncate text-muted-foreground">{window.label}</span>
        <span className="relative h-[3px] rounded-full bg-muted-foreground/30 dark:bg-muted-foreground/20">
          {left > 0 ? (
            <span
              className={cn("absolute inset-y-0 left-0 rounded-full", TONE_FILL[window.tone])}
              style={{ width: `max(${left}%, 6px)` }}
            />
          ) : null}
        </span>
        <span className={cn("text-end font-medium tabular-nums", TONE_TEXT[window.tone])}>
          {left}%
        </span>
      </TooltipTrigger>
      {/* Rows sit 8px inside the card; clear its edge instead of overlapping it. */}
      <TooltipPopup side="left" sideOffset={16}>
        <div className="flex flex-col gap-0.5">
          <span className="text-foreground">
            {gt("{label}: {left}% left", { label: window.label, left })}
          </span>
          {resetsAt ? (
            <span className="text-muted-foreground tabular-nums">
              {resetsIn
                ? gt("Resets {resetsAt} · {resetsIn}", { resetsAt, resetsIn })
                : gt("Resets {resetsAt}", { resetsAt })}
            </span>
          ) : null}
        </div>
      </TooltipPopup>
    </Tooltip>
  );
}
