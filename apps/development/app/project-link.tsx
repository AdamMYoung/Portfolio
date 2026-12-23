"use client";

import type { ReactNode } from "react";
import { capture } from "./consent";

interface ProjectLinkProps {
  href?: string;
  title: string;
  children: ReactNode;
  className?: string;
}

export function ProjectLink({ href, title, children, className }: ProjectLinkProps) {
  const handleClick = () => {
    if (href) {
      capture("project_link_clicked", { project_title: title, project_url: href });
    }
  };

  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
    >
      {children}
    </a>
  );
}
