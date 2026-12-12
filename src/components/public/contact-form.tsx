"use client";

import { useState, type FormEvent } from "react";

type SubmissionState = "idle" | "submitting" | "sent" | "error";

export function ContactForm() {
  const [state, setState] = useState<SubmissionState>("idle");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("submitting");

    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          subject: formData.get("subject"),
          message: formData.get("message"),
          website: formData.get("website"),
        }),
      });

      if (!response.ok) {
        setState("error");
        return;
      }

      form.reset();
      setState("sent");
    } catch {
      setState("error");
    }
  }

  return (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      <div className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input
          autoComplete="off"
          id="contact-website"
          name="website"
          tabIndex={-1}
          type="text"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium" htmlFor="contact-name">
          Name
          <input
            autoComplete="name"
            className="min-w-0 rounded-xl border border-border bg-background px-4 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            id="contact-name"
            maxLength={120}
            name="name"
            required
          />
        </label>
        <label
          className="grid gap-2 text-sm font-medium"
          htmlFor="contact-email"
        >
          Email
          <input
            autoComplete="email"
            className="min-w-0 rounded-xl border border-border bg-background px-4 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            id="contact-email"
            maxLength={254}
            name="email"
            required
            type="email"
          />
        </label>
      </div>
      <label className="grid gap-2 text-sm font-medium" htmlFor="contact-subject">
        Subject
        <input
          className="min-w-0 rounded-xl border border-border bg-background px-4 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
          id="contact-subject"
          maxLength={160}
          name="subject"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium" htmlFor="contact-message">
        Message
        <textarea
          className="min-w-0 resize-y rounded-xl border border-border bg-background px-4 py-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
          id="contact-message"
          maxLength={5000}
          minLength={10}
          name="message"
          required
          rows={5}
        />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={state === "submitting"}
          type="submit"
        >
          {state === "submitting" ? "Sending…" : "Send message"}
        </button>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {state === "sent" && "Thanks — your message has been received."}
          {state === "error" &&
            "Your message could not be sent. Please try again later."}
        </p>
      </div>
    </form>
  );
}
