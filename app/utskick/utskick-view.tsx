"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@/app/components/form/zodResolver";
import {
  sendAnnouncement,
  testAnnouncement,
  type AnnouncementResult,
} from "@/app/actions/announcements";
import { PageCrumb } from "@/app/components/page-crumb";
import { announcementFormSchema, type AnnouncementFormValues } from "@/app/lib/schemas";
import type { AnnouncementOptions } from "@/app/lib/dal";
import {
  BUTTON,
  ERROR_TEXT,
  Field,
  GHOST_BUTTON,
  OK_TEXT,
  Section,
  SelectField,
  TextAreaField,
} from "@/app/konto/ui";

type Review = {
  values: AnnouncementFormValues;
  // Sent along so the API recognises a repeat of the same reviewed announcement.
  key: string;
};

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-[#58636A]">{label}</dt>
      <dd className="whitespace-pre-wrap break-words">{value}</dd>
    </div>
  );
}

function AnnouncementForm({ options }: { options: AnnouncementOptions }) {
  const [review, setReview] = useState<Review | null>(null);
  const [pending, setPending] = useState<"test" | "send" | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<AnnouncementFormValues>({
    resolver: zodResolver(announcementFormSchema),
    defaultValues: {
      domain: options.senders[0]?.value ?? "",
      title: "",
      text: "",
      url: "",
      send_email: false,
    },
  });

  /** Runs one of the two sends and shows its errors. Null when it failed. */
  const run = async (kind: "test" | "send", action: () => Promise<AnnouncementResult>) => {
    setStatus(null);
    clearErrors();
    setPending(kind);
    try {
      const result = await action();
      if (result.fieldErrors) {
        // The fields are in the form, not in the review.
        setReview(null);
        for (const [key, message] of Object.entries(result.fieldErrors)) {
          if (message) setError(key as keyof AnnouncementFormValues, { message });
        }
        return null;
      }
      if (result.error) {
        setError("root", { message: result.error });
        return null;
      }
      return result;
    } catch {
      setError("root", { message: "Anropet avbröts innan svaret kom. Försök igen." });
      return null;
    } finally {
      setPending(null);
    }
  };

  const openReview = handleSubmit((values) => {
    setStatus(null);
    setReview({ values, key: `${Date.now()}-${Math.random().toString(36).slice(2)}` });
  });

  const sendTest = handleSubmit(async (values) => {
    if (await run("test", () => testAnnouncement(values))) setStatus("Testet är på väg till dig.");
  });

  const send = async ({ values, key }: Review) => {
    const result = await run("send", () => sendAnnouncement(values, key));
    if (!result) return;
    setReview(null);
    reset();
    setStatus(
      result.queued
        ? "Utskicket är på väg till alla aktiva användare."
        : "Utskicket var redan skickat och skickades inte igen.",
    );
  };

  if (review) {
    const { values } = review;
    const sender = options.senders.find((option) => option.value === values.domain);
    return (
      <Section title="Granska utskicket">
        <dl className="flex max-w-md flex-col gap-4">
          <ReviewRow label="Avsändare" value={sender?.label ?? values.domain} />
          <ReviewRow label="Rubrik" value={values.title} />
          <ReviewRow label="Text" value={values.text} />
          <ReviewRow label="Länk" value={values.url || "Ingen"} />
          <ReviewRow label="Mejl" value={values.send_email ? "Ja, till dem som inte har push" : "Nej"} />
        </dl>
        <p className="max-w-md text-sm">
          Skickas till {options.recipient_count}{" "}
          {options.recipient_count === 1 ? "aktiv användare" : "aktiva användare"}. Ett utskick kan inte ångras.
        </p>
        {errors.root && <p role="alert" className={ERROR_TEXT}>{errors.root.message}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" className={BUTTON} disabled={pending !== null} onClick={() => void send(review)}>
            {pending === "send" ? "Skickar …" : "Skicka till alla"}
          </button>
          <button
            type="button"
            className={GHOST_BUTTON}
            disabled={pending !== null}
            onClick={() => {
              clearErrors();
              setReview(null);
            }}
          >
            Ändra
          </button>
        </div>
      </Section>
    );
  }

  return (
    <Section title="Nytt utskick">
      <form onSubmit={openReview} noValidate className="flex max-w-md flex-col gap-4">
        <SelectField label="Avsändare" error={errors.domain} {...register("domain")}>
          {options.senders.map((sender) => (
            <option key={sender.value} value={sender.value}>
              {sender.label}
            </option>
          ))}
        </SelectField>
        <p className="text-sm text-[#58636A]">
          Origo syns i alla appar, en app bara i den appen. Notisen går till alla aktiva användare.
        </p>
        <Field label="Rubrik" error={errors.title} {...register("title")} />
        <TextAreaField label="Text" error={errors.text} {...register("text")} />
        <Field
          label="Länk (valfritt)"
          type="url"
          placeholder="https://"
          error={errors.url}
          {...register("url")}
        />
        <label className="flex items-center gap-2 text-sm text-[#1B252B]">
          <input type="checkbox" {...register("send_email")} />
          Mejla dem som inte har push
        </label>

        {errors.root && <p role="alert" className={ERROR_TEXT}>{errors.root.message}</p>}
        {status && <p role="status" className={OK_TEXT}>{status}</p>}

        <div className="flex flex-wrap gap-3">
          <button type="submit" className={BUTTON} disabled={pending !== null}>
            Granska
          </button>
          <button
            type="button"
            className={GHOST_BUTTON}
            disabled={pending !== null}
            onClick={() => void sendTest()}
          >
            {pending === "test" ? "Skickar …" : "Skicka test till mig"}
          </button>
        </div>
      </form>
    </Section>
  );
}

export function UtskickView({ options }: { options: AnnouncementOptions | null }) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#E7E5DE] px-5 py-6 text-[#1B252B] sm:px-10 sm:py-10">
      <span aria-hidden className="absolute left-1/2 top-0 h-full w-px bg-[#1B252B]/15" />
      <div className="relative mx-auto max-w-6xl">
        <PageCrumb crumb="Origo / Utskick" backHref="/" backLabel="Origo" />
        <h1 className="mb-12 mt-16 text-5xl font-medium tracking-[-0.06em] sm:text-6xl">Utskick</h1>
        {options ? (
          <AnnouncementForm options={options} />
        ) : (
          <p role="alert" className={ERROR_TEXT}>
            Kunde inte hämta avsändare och antal mottagare från Origos API. Ladda om sidan.
          </p>
        )}
      </div>
    </main>
  );
}
