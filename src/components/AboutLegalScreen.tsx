import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LEGAL_COPY } from "../constants/legal";

export const AboutLegalScreen: React.FC = () => {
  const navigate = useNavigate();

  const handleBack = () => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIdx > 0) {
      navigate(-1);
    } else {
      navigate("/", { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-base)] text-[var(--color-text-1)] px-4 sm:px-0 py-6 pb-16">
      <div className="max-w-2xl sm:max-w-[720px] lg:max-w-[800px] mx-auto w-full">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 min-h-[44px] pr-3 mb-4 text-[var(--color-text-2)] hover:text-[var(--color-text-1)] font-mono text-xs font-semibold uppercase tracking-widest cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{LEGAL_COPY.backLabel}</span>
        </button>

        <article className="bg-[var(--color-surface)] border-[1.5px] border-[var(--color-text-1)] rounded-[8px] p-6 md:p-8 space-y-6">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-[var(--color-text-1)] border-b border-[var(--color-border)] pb-4">
            {LEGAL_COPY.pageTitle}
          </h1>

          {LEGAL_COPY.sections.map((section) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="font-body text-lg font-bold text-[var(--color-text-1)]">
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className="font-body text-[15px] leading-relaxed text-[var(--color-text-2)] max-w-[70ch]"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}

          <section className="space-y-2 pt-2 border-t border-[var(--color-border)]">
            <h2 className="font-body text-lg font-bold text-[var(--color-text-1)]">
              {LEGAL_COPY.contactHeading}
            </h2>
            <p className="font-body text-[15px] leading-relaxed text-[var(--color-text-2)]">
              <a
                href={`mailto:${LEGAL_COPY.contactEmail}`}
                className="text-[var(--color-text-1)] underline underline-offset-2 hover:opacity-80"
              >
                {LEGAL_COPY.contactEmail}
              </a>
            </p>
          </section>
        </article>
      </div>
    </div>
  );
};
