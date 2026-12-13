"use client";

export function ResumeDownloadLink() {
  function recordDownload(): void {
    const referrer = document.referrer;
    void fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_type: "resume_download",
        path: window.location.pathname,
        ...(referrer ? { referrer } : {}),
      }),
      keepalive: true,
    })
      .then((response) => {
        if (!response.ok) {
          console.error("[resume] Download analytics request failed", {
            status: response.status,
          });
        }
      })
      .catch(() => {
        console.error("[resume] Download analytics request could not be sent.");
      });
  }

  return (
    <a
      className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
      href="/api/resume/download"
      onClick={recordDownload}
    >
      Download resume
    </a>
  );
}
