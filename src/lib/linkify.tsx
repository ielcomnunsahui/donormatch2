import { Fragment, type ReactNode } from "react";

const URL_REGEX = /((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?)"'])/gi;

/** Turns plain text containing URLs into React nodes with clickable links. */
export function linkify(text: string): ReactNode[] {
  const parts = text.split(URL_REGEX);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      const href = part.startsWith("http") ? part : `https://${part}`;
      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-2 hover:opacity-80 break-words"
        >
          {part}
        </a>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}
