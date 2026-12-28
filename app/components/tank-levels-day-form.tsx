import {
  getFormProps,
  useForm,
  type SubmissionResult,
} from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { useState, type KeyboardEvent } from "react";
import { Form, Link, useNavigation } from "react-router";

import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import {
  formatMelbourneTime,
  formatMelbourneYmd,
} from "~/lib/datetime";
import { tankLevelDisplayWarnings } from "~/lib/tank-levels";
import {
  tankDaySaveSchema,
  tankLevelFieldName,
  tankNoteFieldName,
  tankPhotoFieldName,
} from "~/lib/tank-levels.schema";
import type {
  TankDayRow,
  TankLevelAuditRow,
} from "~/lib/tank-levels.server";
import { cn } from "~/lib/utils";

type Props = {
  day: string;
  today: string;
  operatorName: string;
  rows: TankDayRow[];
  audits: TankLevelAuditRow[];
  canEdit: boolean;
  canManage: boolean;
  loggedCount: number;
  confirmed?: boolean;
  lastResult?: SubmissionResult<string[]> | null;
  formError?: string | null;
  message?: string | null;
  warnings?: Record<string, string[]>;
};

/** Level (kg) value captured when the operator left the field. */
type BlurredLevel = {
  day: string;
  savedKg: number | null;
  value: string;
};

const INVALID_LEVEL = "invalid";

function levelInputValue(input: HTMLInputElement): string {
  // Number inputs report unparseable text (e.g. "-") as an empty value.
  return input.validity.badInput ? INVALID_LEVEL : input.value;
}

export function TankLevelsDayForm({
  day,
  today,
  operatorName,
  rows,
  audits,
  canEdit,
  canManage,
  loggedCount,
  confirmed = false,
  lastResult,
  formError,
  message,
  warnings = {},
}: Props) {
  const navigation = useNavigation();
  const isSubmitting = navigation.state !== "idle";
  const dayLabel = formatMelbourneYmd(day) ?? day;
  const isToday = day === today;
  const complete = rows.length > 0 && loggedCount >= rows.length;
  const progressPct =
    rows.length === 0
      ? 0
      : Math.min(100, Math.round((loggedCount / rows.length) * 100));

  const defaultLevelKg: Record<string, string> = {};
  const defaultNote: Record<string, string> = {};
  for (const row of rows) {
    defaultLevelKg[row.id] =
      row.levelKg == null ? "" : String(row.levelKg);
    defaultNote[row.id] = row.note ?? "";
  }

  const [blurredLevels, setBlurredLevels] = useState<
    Record<string, BlurredLevel>
  >({});

  const [form] = useForm({
    lastResult: lastResult ?? undefined,
    onValidate({ form: formElement, formData }) {
      for (const row of rows) {
        const name = tankLevelFieldName(row.id);
        const input = formElement.elements.namedItem(name);
        if (input instanceof HTMLInputElement && input.validity.badInput) {
          formData.set(name, INVALID_LEVEL);
        }
      }
      return parseWithZod(formData, { schema: tankDaySaveSchema });
    },
    onSubmit(event) {
      const formElement = event.currentTarget;
      const next: Record<string, BlurredLevel> = {};
      for (const row of rows) {
        const input = formElement.elements.namedItem(
          tankLevelFieldName(row.id),
        );
        if (input instanceof HTMLInputElement) {
          next[row.id] = {
            day,
            savedKg: row.levelKg,
            value: levelInputValue(input),
          };
        }
      }
      setBlurredLevels(next);
    },
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    defaultValue: {
      day,
      levelKg: defaultLevelKg,
      note: defaultNote,
    },
  });

  const fieldErrors = form.allErrors;

  function captureLevel(row: TankDayRow, input: HTMLInputElement) {
    const value = levelInputValue(input);
    setBlurredLevels((prev) => ({
      ...prev,
      [row.id]: { day, savedKg: row.levelKg, value },
    }));
  }

  function handleLevelKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    next: TankDayRow | undefined,
  ) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    const input = event.currentTarget;
    const nextInput = next
      ? input.form?.elements.namedItem(tankLevelFieldName(next.id))
      : null;
    if (nextInput instanceof HTMLInputElement) {
      nextInput.focus();
    } else {
      input.blur();
    }
  }

  if (complete && (confirmed || isToday)) {
    // Done state: still allow edits via the form below when canEdit.
  }

  return (
    <div className="grid gap-4">
      <header className="rounded-2xl border border-border/80 bg-gradient-to-br from-brand-navy/95 via-brand-navy to-[#0a3a4a] px-4 py-5 text-white shadow-sm sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-white/70">
              Tank checklist
            </p>
            <h2 className="mt-1 font-heading text-2xl font-semibold tracking-tight">
              {dayLabel}
            </h2>
            <p className="mt-1 text-sm text-white/85">
              Operator · {operatorName}
              {!isToday ? " · past day" : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <>
                <Button
                  asChild
                  variant="secondary"
                  size="lg"
                  className="min-h-11 border-0 bg-white/15 text-white hover:bg-white/25"
                >
                  <Link to="/tank-levels/month">Month export</Link>
                </Button>
                <Button
                  asChild
                  variant="secondary"
                  size="lg"
                  className="min-h-11 border-0 bg-white/15 text-white hover:bg-white/25"
                >
                  <Link to="/tank-levels/manage">Manage</Link>
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium tabular-nums">
              {loggedCount} of {rows.length} tanks logged
            </span>
            <span className="text-white/75 tabular-nums">{progressPct}%</span>
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-white/20"
            role="progressbar"
            aria-valuenow={loggedCount}
            aria-valuemin={0}
            aria-valuemax={rows.length}
            aria-label="Checklist progress"
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500 ease-out",
                complete ? "bg-emerald-400" : "bg-amber-300",
              )}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      {complete ? (
        <Alert className="border-emerald-500/40 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-50">
          <AlertTitle>
            {confirmed ? "Day confirmed" : "Checklist complete"}
          </AlertTitle>
          <AlertDescription>
            Every active tank has a kg reading for {dayLabel}.
            {canEdit
              ? " You can still edit values below if something needs correcting."
              : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <Form
        method="get"
        preventScrollReset
        className="grid gap-3 rounded-xl border bg-card p-4 sm:flex sm:flex-wrap sm:items-end"
      >
        <div className="grid min-w-0 flex-1 gap-1.5 sm:max-w-xs">
          <Label htmlFor="tank-levels-day">Date</Label>
          <Input
            id="tank-levels-day"
            name="date"
            type="date"
            defaultValue={day}
            className="h-12 w-full text-base"
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          size="lg"
          className="min-h-12 w-full sm:w-auto"
        >
          Show day
        </Button>
        {isToday ? null : (
          <Button asChild variant="outline" size="lg" className="min-h-12">
            <Link to={`/tank-levels?date=${encodeURIComponent(today)}`}>
              Today
            </Link>
          </Button>
        )}
      </Form>

      <Form
        method="post"
        encType="multipart/form-data"
        {...getFormProps(form)}
        className="grid gap-4"
      >
        <input type="hidden" name="day" value={day} />

        {!canEdit ? (
          <Alert>
            <AlertTitle>Read only</AlertTitle>
            <AlertDescription>
              Only managers (admins) can change levels for previous days.
              Switch to today to log or edit.
            </AlertDescription>
          </Alert>
        ) : null}

        {formError ? (
          <Alert variant="destructive">
            <AlertTitle>Could not save</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}

        {message ? (
          <Alert>
            <AlertTitle>Saved</AlertTitle>
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}

        {rows.length === 0 ? (
          <div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
            No active tanks yet.
            {canManage ? (
              <>
                {" "}
                <Link
                  to="/tank-levels/manage"
                  className="text-brand underline-offset-4 hover:underline"
                >
                  Add tanks
                </Link>{" "}
                or sync the seed roster.
              </>
            ) : (
              " Ask an admin to set up the tank roster."
            )}
          </div>
        ) : (
          <ul className="grid list-none gap-3 p-0">
            {rows.map((row, index) => {
              const blurred = blurredLevels[row.id];
              const entered =
                blurred && blurred.day === day && blurred.savedKg === row.levelKg
                  ? blurred.value
                  : undefined;
              const warn = tankLevelDisplayWarnings({
                savedKg: row.levelKg,
                entered,
                actionWarnings: warnings[row.id],
                capacityKg: row.capacityKg,
                lowLimitKg: row.lowLimitKg,
                highLimitKg: row.highLimitKg,
                yesterdayKg: row.yesterdayKg,
              });
              const inputName = tankLevelFieldName(row.id);
              const errors = fieldErrors[inputName] ?? [];
              const errorId = `level-error-${row.id}`;
              const warnId = `warn-${row.id}`;
              const nextRow = rows[index + 1];
              const describedBy =
                [
                  errors.length > 0 ? errorId : null,
                  warn.length > 0 ? warnId : null,
                ]
                  .filter(Boolean)
                  .join(" ") || undefined;
              const noteName = tankNoteFieldName(row.id);
              const photoName = `photoFile.${row.id}`;
              const photoHiddenName = tankPhotoFieldName(row.id);
              const inputId = `level-${row.id}`;
              const hasLevel = row.levelKg != null;
              const detailsId = `extras-${row.id}`;

              return (
                <li key={row.id}>
                  <article
                    className={cn(
                      "rounded-2xl border bg-card p-4 shadow-sm ring-1 ring-foreground/5",
                      hasLevel
                        ? "border-l-4 border-l-brand"
                        : "border-l-4 border-l-transparent",
                      warn.length > 0 && "border-amber-400/80",
                    )}
                  >
                    <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="font-heading text-xl font-semibold tracking-tight text-brand-navy">
                        <span className="mr-2 text-sm font-medium text-muted-foreground tabular-nums">
                          {index + 1}.
                        </span>
                        {row.code}
                      </p>
                      <p className="text-sm tabular-nums text-muted-foreground">
                        Cap{" "}
                        <span className="font-medium text-foreground">
                          {row.capacityKg.toLocaleString("en-AU")}
                        </span>{" "}
                        kg
                      </p>
                    </div>
                    <p className="mb-2 text-sm text-muted-foreground">
                      {row.product}
                    </p>
                    <p className="mb-3 text-sm tabular-nums text-muted-foreground">
                      Yesterday:{" "}
                      {row.yesterdayKg == null ? (
                        <span className="italic">no reading</span>
                      ) : (
                        <span className="font-medium text-foreground">
                          {row.yesterdayKg.toLocaleString("en-AU")} kg
                        </span>
                      )}
                      {row.readingUpdatedAt ? (
                        <>
                          {" "}
                          · logged{" "}
                          {formatMelbourneTime(row.readingUpdatedAt) ??
                            "—"}
                          {row.recordedByName
                            ? ` by ${row.recordedByName}`
                            : null}
                        </>
                      ) : null}
                    </p>

                    <div className="grid gap-1.5">
                      <Label
                        htmlFor={inputId}
                        className="text-sm font-medium text-foreground"
                      >
                        Level (kg)
                      </Label>
                      <Input
                        id={inputId}
                        name={inputName}
                        type="number"
                        inputMode="numeric"
                        enterKeyHint={nextRow ? "next" : "done"}
                        min={0}
                        step={1}
                        defaultValue={
                          row.levelKg == null ? "" : String(row.levelKg)
                        }
                        disabled={!canEdit || isSubmitting}
                        onBlur={(event) =>
                          captureLevel(row, event.currentTarget)
                        }
                        onKeyDown={(event) =>
                          handleLevelKeyDown(event, nextRow)
                        }
                        className={cn(
                          "h-14 w-full text-xl tabular-nums",
                          warn.length > 0 && "border-amber-500",
                        )}
                        aria-label={`${row.code} level kg`}
                        aria-invalid={errors.length > 0 || undefined}
                        aria-describedby={describedBy}
                      />
                      {errors.length > 0 ? (
                        <p id={errorId} className="text-sm text-destructive">
                          {errors.join(" ")}
                        </p>
                      ) : null}
                      {warn.length > 0 ? (
                        <ul
                          id={warnId}
                          className="grid gap-1 text-sm text-amber-800 dark:text-amber-300"
                        >
                          {warn.map((text) => (
                            <li key={text}>{text}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>

                    <details id={detailsId} className="mt-3">
                      <summary
                        tabIndex={-1}
                        className="cursor-pointer select-none py-2 text-sm font-medium text-brand-navy"
                      >
                        Note & photo (optional)
                      </summary>
                      <div className="mt-2 grid gap-3">
                        <div className="grid gap-1.5">
                          <Label htmlFor={`note-${row.id}`}>Note</Label>
                          <Textarea
                            id={`note-${row.id}`}
                            name={noteName}
                            defaultValue={row.note ?? ""}
                            disabled={!canEdit || isSubmitting}
                            rows={2}
                            className="min-h-16 text-base"
                            maxLength={500}
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`photo-${row.id}`}>Photo</Label>
                          {row.photoDataUrl ? (
                            <img
                              src={row.photoDataUrl}
                              alt={`${row.code} reading photo`}
                              className="max-h-40 w-full rounded-lg object-cover"
                            />
                          ) : null}
                          <Input
                            id={`photo-${row.id}`}
                            name={photoName}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            disabled={!canEdit || isSubmitting}
                            className="h-12 text-base file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2"
                          />
                          {/* Preserve existing photo when no new file is chosen */}
                          {row.photoDataUrl ? (
                            <input
                              type="hidden"
                              name={photoHiddenName}
                              value={row.photoDataUrl}
                            />
                          ) : null}
                          <p className="text-xs text-muted-foreground">
                            Small phone photos only (stored as data URL for
                            Preview).
                          </p>
                        </div>
                      </div>
                    </details>
                  </article>
                </li>
              );
            })}
          </ul>
        )}

        {canEdit && rows.length > 0 ? (
          <div className="sticky bottom-0 z-20 -mx-4 border-t border-border/80 bg-background/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="grid gap-2 sm:flex sm:justify-end sm:gap-3">
              <Button
                type="submit"
                name="intent"
                value="save"
                size="lg"
                disabled={isSubmitting}
                variant="secondary"
                className="min-h-14 w-full text-base sm:w-auto sm:min-w-40"
              >
                {isSubmitting ? "Saving…" : "Save progress"}
              </Button>
              <Button
                type="submit"
                name="intent"
                value="confirm"
                size="lg"
                disabled={isSubmitting}
                className="min-h-14 w-full text-base sm:w-auto sm:min-w-48"
              >
                {isSubmitting
                  ? "Confirming…"
                  : complete
                    ? "Confirm day"
                    : "Save & confirm"}
              </Button>
            </div>
          </div>
        ) : null}
      </Form>

      {canManage && audits.length > 0 ? (
        <section className="rounded-xl border bg-card p-4">
          <h3 className="font-heading text-lg font-semibold text-brand-navy">
            Edit audit
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Who changed levels on {dayLabel} (newest first).
          </p>
          <ul className="mt-3 grid list-none gap-2 p-0 text-sm">
            {audits.map((audit) => (
              <li
                key={audit.id}
                className="rounded-lg border border-border/70 px-3 py-2"
              >
                <p className="font-medium text-foreground">
                  {audit.tankCode}:{" "}
                  {audit.oldLevelKg == null
                    ? "—"
                    : audit.oldLevelKg.toLocaleString("en-AU")}{" "}
                  → {audit.newLevelKg.toLocaleString("en-AU")} kg
                </p>
                <p className="text-muted-foreground">
                  {audit.editorName ?? "Unknown"} ·{" "}
                  {formatMelbourneTime(audit.editedAt) ?? "—"}
                  {audit.oldNote !== audit.newNote
                    ? ` · note updated`
                    : null}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
