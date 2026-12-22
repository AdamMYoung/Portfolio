/** The editor's own icons: one path each on a 24 × 24 grid. */
const PATHS = {
  heading: "M6 5v14M18 5v14M6 12h12",
  subheading: "M4 6v12M12 6v12M4 12h8M16 11h4l-3 3.2c2.5 0 3.4 3.8.5 3.8-1 0-1.6-.4-2-1",
  bold: "M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z",
  italic: "M10 5h8M6 19h8M14 5l-4 14",
  strike:
    "M4 12h16M17 7.5C16 5.500 8 4 7.500 8c0 1.500 1 2.600 3 3.200M7 16.500c1 2.500 9.500 3.500 10-.5 0-.8-.2-1.400-.7-2",
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5",
  link: "M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1",
  bullets: "M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01",
  numbers: "M10 6h10M10 12h10M10 18h10M4 5l1.500-1v5M4 14.500c1.500-2 3-.5 2 .8L4 18h3",
  tasks: "M4 5h5v5H4zM13 7.500h7M4 16l1.800 2L9 14.500M13 16.500h7",
  quote: "M5 5v14M10 7h10M10 12h10M10 17h6",
  block: "M4 5h16v14H4zM10 9.500L7.500 12l2.500 2.500M14 9.500l2.500 2.500-2.500 2.500",
  table: "M4 5h16v14H4zM4 10h16M4 14.500h16M12 5v14",
  rule: "M4 12h16",
  footnote: "M5 7h7M8.500 7v11M16 5l2-1v6",
  image: "M4 5h16v14H4zM4 16l4.500-4.500 4 4 2.500-2.500 5 5M15.500 9h.01",
  figure: "M4 5h6v5H4zM14 14h6v5h-6zM10 7.500h7V14M7 10v6.500h7",
  menu: "M4 6h16M4 12h16M4 18h16",
  write: "M5 19l1-4L16.500 4.500l3 3L9 18z",
  split: "M4 5h16v14H4zM12 5v14",
  read: "M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5",
  details: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  open: "M9 5H5v14h14v-4M13 5h6v6M19 5l-9 9",
  help: "M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500h.01",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  check: "M5 12.500l4.500 4.500L19 7.500",
  close: "M6 6l12 12M18 6L6 18",
} as const;
export type IconName = keyof typeof PATHS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="ed-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
