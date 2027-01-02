"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { CalendarDays } from "lucide-react";
import { autoSlash, badDateReason, dmyToIso, isoToDmy, normalizeTime } from "@/lib/date-input";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { useI18n } from "@/lib/i18n/I18nProvider";

// A browser draws <input type="date"> in ITS OWN language, so a Chrome set to
// English (United States) shows mm/dd/yyyy whatever the page says. These two
// components show and accept DD/MM/YYYY on every device and still submit ISO
// YYYY-MM-DD (or YYYY-MM-DDTHH:MM), so no server action sees a difference.
// Inputs stay Gregorian in Thai too — see docs/decisions/2026-10-13-date-input.md.

type ChangeLike = { target: { value: string } };
type InputProps = Omit<
  ComponentProps<"input">,
  "type" | "value" | "defaultValue" | "onChange" | "inputMode" | "pattern" | "placeholder"
>;
type Props = InputProps & {
  value?: string;
  defaultValue?: string | null;
  onChange?: (e: ChangeLike) => void;
};



function outOfRange(v: Dictionary["validation"], iso: string, min?: string | number, max?: string | number) {
  if (min && iso < String(min).slice(0, 10)) return v.notBefore(isoToDmy(String(min).slice(0, 10)));
  if (max && iso > String(max).slice(0, 10)) return v.notAfter(isoToDmy(String(max).slice(0, 10)));
  return "";
}

function badDateMessage(v: Dictionary["validation"], text: string) {
  const why = badDateReason(text);
  if (why.kind === "notAMonth") return v.dateNotAMonth(why.month);
  if (why.kind === "noSuchDay") return v.dateNoSuchDay(why.day, why.last);
  return v.dateFormat;
}

/** Drop-in for `<input type="date">`: same props, `onChange` gets `e.target.value` as ISO. */
export function DateInput({ value, defaultValue, onChange, className, name, min, max, required, disabled, id, ...rest }: Props) {
  const { t } = useI18n();
  const [text, setText] = useState(isoToDmy((value ?? defaultValue ?? "") as string));
  const visible = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const iso = dmyToIso(text);

  // A controlled value changed from outside (a reset, a default filled in).
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== undefined && value !== iso) setText(isoToDmy(value));
  }

  useEffect(() => {
    const msg = text === "" ? "" : iso === "" ? badDateMessage(t.validation, text) : outOfRange(t.validation, iso, min, max);
    visible.current?.setCustomValidity(msg);
  }, [text, iso, min, max, t]);

  function commit(next: string) {
    setText(next);
    const nextIso = dmyToIso(next);
    if (next === "" || nextIso !== "") onChange?.({ target: { value: nextIso } });
  }

  return (
    <span className="flex min-w-0 items-center gap-2">
      <input
        {...rest}
        id={id}
        ref={visible}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="DD/MM/YYYY"
        maxLength={10}
        data-date-box
        required={required}
        disabled={disabled}
        value={text}
        onChange={(e) => commit(autoSlash(e.target.value))}
        onBlur={(e) => {
          const parsed = dmyToIso(e.target.value);
          if (parsed) commit(isoToDmy(parsed));
        }}
        className={`min-w-0 flex-1 ${className ?? ""}`}
      />
      {name && <input type="hidden" name={name} value={iso} disabled={disabled} />}
      {/* The native date input sits over the button, full size and invisible (opacity 0,
          never sr-only or display:none): on iPhone Safari a tap must land on the real input
          for the date wheel to open, and showPicker() on a hidden one does nothing without
          throwing. Desktop browsers only open from a script, so click calls showPicker there. */}
      <span className="relative shrink-0">
        <span
          aria-hidden
          data-date-button
          className={`flex items-center justify-center rounded border border-border bg-surface p-2 text-muted ${disabled ? "opacity-50" : "hover:text-foreground"}`}
        >
          <CalendarDays size={18} aria-hidden />
        </span>
        <input
          ref={picker}
          type="date"
          tabIndex={-1}
          aria-label={t.common.openCalendar}
          disabled={disabled}
          min={min}
          max={max}
          value={iso}
          onChange={(e) => commit(isoToDmy(e.target.value))}
          onClick={() => {
            if (window.matchMedia("(pointer: coarse)").matches) return;
            try {
              picker.current?.showPicker();
            } catch {
              visible.current?.focus();
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
        />
      </span>
    </span>
  );
}

/** Drop-in for `<input type="datetime-local">`: DD/MM/YYYY plus a 24-hour HH:MM, submitted as `YYYY-MM-DDTHH:MM`. */
export function DateTimeInput({ value, defaultValue, onChange, className, name, required, disabled, id, min, max, oneLine = false, ...rest }: Props & {
  /** Keep the date box, calendar button and time box on one line even on a phone (the vet visit forms, #pgfx5 t10). */
  oneLine?: boolean;
}) {
  const { t } = useI18n();
  const start = (value ?? defaultValue ?? "") as string;
  const [date, setDate] = useState(isoToDmy(start.slice(0, 10)));
  const [time, setTime] = useState(start.slice(11, 16));
  const timeRef = useRef<HTMLInputElement>(null);
  const dateIso = dmyToIso(date);
  const timeOk = normalizeTime(time);
  const combined = dateIso && timeOk ? `${dateIso}T${timeOk}` : "";

  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== undefined && value !== combined) {
      setDate(isoToDmy(value.slice(0, 10)));
      setTime(value.slice(11, 16));
    }
  }

  useEffect(() => {
    timeRef.current?.setCustomValidity(time === "" || timeOk ? "" : t.validation.timeFormat);
  }, [time, timeOk, t]);

  function emit(d: string, t: string) {
    const di = dmyToIso(d);
    const ti = normalizeTime(t);
    if (di && ti) onChange?.({ target: { value: `${di}T${ti}` } });
    else if (d === "" && t === "") onChange?.({ target: { value: "" } });
  }

  return (
    <span className={`flex items-center gap-2 ${oneLine ? "flex-nowrap [&>span:first-child]:flex-1" : "flex-wrap"}`}>
      <DateInput
        {...rest}
        id={id}
        required={required}
        disabled={disabled}
        min={min ? String(min).slice(0, 10) : undefined}
        max={max ? String(max).slice(0, 10) : undefined}
        value={date === "" ? "" : dateIso}
        onChange={(e) => {
          const next = isoToDmy(e.target.value);
          setDate(next);
          emit(next, time);
        }}
        className={className}
      />
      <input
        ref={timeRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="HH:MM"
        aria-label={t.common.timeField}
        maxLength={5}
        data-date-box
        required={required}
        disabled={disabled}
        value={time}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d:]/g, "");
          const next = /^\d{2}$/.test(raw) && raw.length > time.length ? `${raw}:` : raw;
          setTime(next);
          emit(date, next);
        }}
        onBlur={() => timeOk && setTime(timeOk)}
        className={`${oneLine ? "w-20 shrink-0" : "w-24"} ${className ?? ""}`}
      />
      {name && <input type="hidden" name={name} value={combined} disabled={disabled} />}
    </span>
  );
}
