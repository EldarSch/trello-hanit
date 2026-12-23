/** Line icons (24px grid, the "חנית" design set), colored with currentColor. */
const paths = {
  grid: 'M3 5Q3 3 5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19ZM8 8V16M12 8V12M16 8V14',
  user: 'M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21C4 12 20 12 20 21',
  users: 'M15 20V18C15 13 3 13 3 18V20M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4Q22 7.5 16 11M17 14Q22 15 21 20',
  bell: 'M18 10C18 2 6 2 6 10Q6 14 4 16Q3 18 5 18H19Q21 18 20 16Q18 14 18 10M10 21Q12 23 14 21M12 2V4',
  gear: 'M10 2h4l.7 2.4 2 .9 2.4-1.1 2.6 3.9-1.8 2v3.8l1.8 2-2.6 3.9-2.4-1.1-2 .9L14 22h-4l-.7-2.4-2-.9-2.4 1.1-2.6-3.9 1.8-2v-3.8l-1.8-2 2.6-3.9 2.4 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0',
  comment: 'M21 11a9 8 0 0 1-12 8L3 21L4.5 15A9 8 0 1 1 21 11Z',
  checkbox: 'M9 5H5Q3 5 3 7V19Q3 21 5 21H17Q19 21 19 19V15M8 12L12 16L21 5',
  clock: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 7V12L16 14',
  clip: 'M21 11L12 20a6 6 0 0 1-8.5-8.5l9-9a4 4 0 0 1 5.7 5.7L9 17.4a2 2 0 0 1-2.8-2.8L15 6',
  desc: 'M4 6h16M4 12h16M4 18h10',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19',
  star: 'M12 2L15.1 8.3L22 9.3L17 14.2L18.2 21L12 17.8L5.8 21L7 14.2L2 9.3L8.9 8.3Z',
  chevron: 'M6 9L12 15L18 9',
  trash: 'M3 6H21M6 6L7 21H17L18 6M10 10V17M14 10V17M9 6V3H15V6',
  check: 'M4 12L10 18L20 6',
  archive: 'M3 4H21V9H3ZM5 9V20H19V9M10 13H14',
  pulse: 'M2 12H7L10 3L14 21L17 12H22',
  search: 'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15L21 21',
  plus: 'M12 4V20M4 12H20',
  dots: 'M5 12h.1M12 12h.1M19 12h.1',
  filter: 'M3 6H21M6 12H18M10 18H14',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  upload: 'M12 16V4M6 10l6-6 6 6M4 20h16',
  logout: 'M10 4H4v16h6M10 12h12M17 7l5 5-5 5',
  phone: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2',
  board: 'M3 5Q3 3 5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19ZM8 8V16M12 8V12M16 8V14',
  anchor: 'M12 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 8v13M5 12H2a10 10 0 0 0 20 0h-3M8 11h8',
  moon: 'M19 16A9 9 0 0 1 8 4A9 9 0 1 0 19 16Z',
  stats: 'M4 20V10M12 20V4M20 20V13M2 20H22',
  recur: 'M3 11V9Q3 5 7 5H20M16 1L20 5L16 9M21 13V15Q21 19 17 19H4M8 15L4 19L8 23',
  language: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3Q4 12 12 21Q20 12 12 3',
  boardPeople: 'M16 20v-1.6c0-5.3-14-5.3-14 0V20ZM13 7.4a4 4 0 1 1-8 0a4 4 0 1 1 8 0M15 3.8a3.8 3.8 0 0 1 0 7.4M17 14c3 .4 5 2 5 4.5V20h-3',
  double: 'M2 13l5 5 11-12M12 16l2 2 8-10',
  back: 'M4 12h16m-7-7 7 7-7 7',
  adduser: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20c0-7 14-7 14 0M19 6v6m-3-3h6',
  replay: 'M4 9A8.5 8.5 0 1 1 4 16M4 3V9H10M10 9L15 12L10 15Z',
  tasks: 'M9 5H5Q3 5 3 7V19Q3 21 5 21H17Q19 21 19 19V15M8 12L12 16L21 5',
  team: 'M15 20V18C15 13 3 13 3 18V20M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4Q22 7.5 16 11M17 14Q22 15 21 20',
  down: 'M6 9L12 15L18 9',
  left: 'M15 6L9 12L15 18',
  right: 'M9 6L15 12L9 18',
  share: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19',
  lists: 'M3 4H9V10H3ZM15 4H21V10H15ZM3 14H9V20H3ZM15 14H21V20H15Z',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  close: 'M5 5L19 19M19 5L5 19',
  cal: 'M3 6H21V21H3ZM3 10H21M7 3V7M17 3V7',
  chat: 'M21 11a9 8 0 0 1-12 8L3 21L4.5 15A9 8 0 1 1 21 11Z',
  tag: 'M3 3H12L22 13L13 22L3 12ZM8 8H8.1',
  pen: 'M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10',
  undo: 'M8 5L3 10L8 15M3 10H15a5 5 0 1 1 0 10H11',
  send: 'M21 3L2 10L10 14L14 22ZM10 14L21 3',
  color: 'M3 13L13 3L22 12L12 22ZM6 3L12 9M6 16H18',
  file: 'M5 2H15L20 7V22H5ZM14 2V8H20M8 13H16M8 17H16',
  sun: 'M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0M12 1V3M12 21V23M1 12H3M21 12H23M4 4L5 5M19 19L20 20M4 20L5 19M19 5L20 4',
};

export type IconName = keyof typeof paths;

export default function Icon({ name, size = 20, stroke, className = '' }: { name: IconName; size?: number; stroke?: number; className?: string }) {
  return (
    <svg
      className={'icon ' + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke ?? (name === 'more' || name === 'dots' ? 3.4 : 1.75)}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
