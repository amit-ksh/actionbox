/* eslint-disable react-hooks/rules-of-hooks -- OpenUI's defineComponent renders component as a React component (doc 08 pattern). */
import { useEffect, useId } from "react";
import { defineComponent, useStateField } from "@openuidev/react-lang";
import * as D from "./compose-defs";

// Composer preview cards: every field is an input bound to a $variable, so the user edits the proposal
// in place. Values stay strings; src/lib/compose.ts turns them into a ComposeAction on confirm.

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const list = (v: unknown) => String(v ?? "").split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
const badEmails = (v: unknown) => list(v).filter((e) => !EMAIL.test(e));

function TextField({ label, value, onChange, type = "text", hint, error, max, placeholder, inputMode, list: listId }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; hint?: string; error?: string; max?: number; placeholder?: string;
  inputMode?: "email" | "text"; list?: string;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="ab-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="ab-input" type={type} value={value} maxLength={max} placeholder={placeholder} inputMode={inputMode} list={listId}
        autoComplete="off" spellCheck={type === "text" && !inputMode} aria-invalid={error ? true : undefined} aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)} />
      {hint && <span id={`${id}-h`} className="ab-field-hint">{hint}</span>}
      {error && <span id={`${id}-e`} className="ab-field-err">{error}</span>}
    </div>
  );
}

function AreaField({ label, value, onChange, max = 5000, rows = 5 }: { label: string; value: string; onChange: (v: string) => void; max?: number; rows?: number }) {
  const id = useId();
  return (
    <div className="ab-field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="ab-textarea" rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-c`} />
      <span id={`${id}-c`} className="ab-field-hint ab-mono">{value.length}/{max}</span>
    </div>
  );
}

function SelectField({ label, value, onChange, options, placeholder }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder: string }) {
  const id = useId();
  const known = options.some((o) => o.value === value);
  return (
    <div className="ab-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="ab-input ab-select" value={known ? value : ""} onChange={(e) => onChange(e.target.value)} aria-invalid={!known ? true : undefined}>
        <option value="" disabled>{placeholder}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

const s = (v: unknown) => (v == null ? "" : String(v));
const emailError = (v: unknown) => {
  const bad = badEmails(v);
  return bad.length ? `Not an email address: ${bad.slice(0, 2).join(", ")}${bad.length > 2 ? "…" : ""}` : undefined;
};

export const ComposeEmailPreview = defineComponent({
  ...D.ComposeEmailPreview,
  component: ({ props }) => {
    const to = useStateField("to", props.to);
    const cc = useStateField("cc", props.cc);
    const subject = useStateField("subject", props.subject);
    const body = useStateField("body", props.body);
    const recipients = useStateField("recipients", props.recipients);
    const joined = [s(to.value), s(cc.value)].filter(Boolean).join(", ");
    useEffect(() => {
      if (s(recipients.value) !== joined) recipients.setValue(joined);
    }, [joined, recipients]);
    const n = list(to.value).length + list(cc.value).length;
    return (
      <div className="ab-compose-fields">
        <TextField label="To" value={s(to.value)} onChange={to.setValue} inputMode="email" placeholder="name@company.com, …"
          hint={list(to.value).length ? undefined : "Add who it goes to. Separate addresses with commas."} error={emailError(to.value) ?? (n > 10 ? "At most 10 recipients." : undefined)} />
        <TextField label="Cc" value={s(cc.value)} onChange={cc.setValue} inputMode="email" error={emailError(cc.value)} />
        <TextField label="Subject" value={s(subject.value)} onChange={subject.setValue} max={200} />
        <AreaField label="Message" value={s(body.value)} onChange={body.setValue} rows={7} />
      </div>
    );
  },
});

/** Adds minutes to a local "YYYY-MM-DDTHH:MM" without touching time zones. */
function addMinutesLocal(t: string, min: number) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(t);
  if (!m) return t;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5] + min));
  return d.toISOString().slice(0, 16);
}
const localValue = (t: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t) ? t.slice(0, 16) : "");

export const ComposeEventPreview = defineComponent({
  ...D.ComposeEventPreview,
  component: ({ props }) => {
    const title = useStateField("title", props.title);
    const start = useStateField("start", props.start);
    const end = useStateField("end", props.end);
    const tz = useStateField("tz", props.timezone);
    const attendees = useStateField("attendees", props.attendees);
    const location = useStateField("location", props.location);
    const body = useStateField("body", props.body);
    const meet = useStateField("meet", props.meet);
    const startV = localValue(s(start.value)), endV = localValue(s(end.value));
    const order = startV && endV && endV <= startV ? "End must be after start." : undefined;
    const meetId = useId();
    return (
      <div className="ab-compose-fields">
        <TextField label="Title" value={s(title.value)} onChange={title.setValue} max={200} />
        <div className="ab-compose-row">
          <TextField label="Starts" type="datetime-local" value={startV} onChange={(v) => {
            // Moving the start keeps the length of the event.
            const len = startV && endV ? (Date.parse(`${endV}Z`) - Date.parse(`${startV}Z`)) / 60_000 : 30;
            start.setValue(v);
            if (v) end.setValue(addMinutesLocal(v, len > 0 ? len : 30));
          }} />
          <TextField label="Ends" type="datetime-local" value={endV} onChange={end.setValue} error={order} />
        </div>
        <TextField label="Time zone" value={s(tz.value)} onChange={tz.setValue} hint="IANA name, for example Asia/Kolkata" max={64} />
        <TextField label="Guests" value={s(attendees.value)} onChange={attendees.setValue} inputMode="email" placeholder="name@company.com, …"
          error={emailError(attendees.value) ?? (list(attendees.value).length > 10 ? "At most 10 guests." : undefined)} hint="Guests get an invite when you create it." />
        <TextField label="Location" value={s(location.value)} onChange={location.setValue} max={300} />
        <AreaField label="Description" value={s(body.value)} onChange={body.setValue} rows={3} />
        <label className="ab-check" htmlFor={meetId}>
          <input id={meetId} type="checkbox" checked={meet.value === true} onChange={(e) => meet.setValue(e.target.checked)} />
          Add a Google Meet link
        </label>
      </div>
    );
  },
});

const TARGET_PLACEHOLDER: Record<string, string> = { github: "owner/repo", jira: "Pick a project", clickup: "Pick a list" };

export const ComposeTaskPreview = defineComponent({
  ...D.ComposeTaskPreview,
  component: ({ props }) => {
    const title = useStateField("title", props.title);
    const body = useStateField("body", props.body);
    const target = useStateField("target", props.target);
    const kind = useStateField("issueType", props.issueType);
    const due = useStateField("due", props.due);
    const listId = useId();
    const options = props.targetOptions ?? [];
    const kinds = props.issueTypeOptions ?? [];
    return (
      <div className="ab-compose-fields">
        {props.app === "github" ? (
          <>
            <TextField label={props.targetLabel} value={s(target.value)} onChange={target.setValue} placeholder={TARGET_PLACEHOLDER.github} list={options.length ? listId : undefined}
              error={s(target.value) && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s(target.value)) ? "Use owner/repo." : undefined} />
            {options.length > 0 && <datalist id={listId}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</datalist>}
          </>
        ) : (
          <SelectField label={props.targetLabel} value={s(target.value)} onChange={target.setValue} options={options} placeholder={TARGET_PLACEHOLDER[props.app] ?? "Pick one"} />
        )}
        <TextField label={props.app === "jira" ? "Summary" : props.app === "clickup" ? "Task name" : "Title"} value={s(title.value)} onChange={title.setValue} max={props.app === "github" ? 256 : 200} />
        {props.issueType != null && (kinds.length ? (
          <SelectField label={props.issueTypeLabel ?? "Type"} value={s(kind.value)} onChange={kind.setValue} options={kinds} placeholder="Pick a type" />
        ) : (
          <TextField label={props.issueTypeLabel ?? "Labels"} value={s(kind.value)} onChange={kind.setValue} hint={props.app === "github" ? "Comma separated. Labels need push access." : undefined} />
        ))}
        {props.due != null && <TextField label="Due date" type="date" value={s(due.value).slice(0, 10)} onChange={due.setValue} />}
        <AreaField label="Description" value={s(body.value)} onChange={body.setValue} rows={4} />
      </div>
    );
  },
});

export const ComposeBar = defineComponent({
  ...D.ComposeBar,
  component: ({ props, renderNode }) => (
    <div className="ab-card-actions">
      {renderNode(props.primary)}
      {renderNode(props.secondary ?? [])}
      {props.note && <span className="ab-note" style={{ alignSelf: "center" }}>{props.note}</span>}
    </div>
  ),
});

export const composeComponents = [ComposeEmailPreview, ComposeEventPreview, ComposeTaskPreview, ComposeBar];
