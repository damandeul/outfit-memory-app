const lines = {
  closet: 'M9 7a3 3 0 1 1 5 2.3L12 11 2 17q-1 2 1 2h18q2 0 1-2l-10-6',
  records:
    'M5 4h14q2 0 2 2v14H3V6q0-2 2-2M7 2v4M17 2v4M3 9h18M7 13h2m3 0h2m-7 3h2',
  recommend: 'M10 3Q9 12 2 13q7 1 8 9 1-8 8-9-7-1-8-10M19 2v6m-3-3h6',
  settings:
    'M9 4l1-2h4l1 2 3 2 2-.2 2 4-2 2v1l2 2-2 4-3-.5-2 1-1 2.5h-4l-1-2.5-2-1-3 .5-2-4 2-2v-1L2 10l2-4 2 .2zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  plus: 'M12 4v16M4 12h16',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  album: 'M3 3h18v18H3zM3 17l5-5 4 4 4-6 5 7M9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  ALL: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  TOP: 'M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z',
  BOTTOM: 'M6 3h12l2 18h-6L12 9l-2 12H4zM6 7h12',
  DRESS: 'M8 3h2q2 4 4 0h2l-1 7 5 10q-8 2-16 0l5-10zM9 10h6',
  OUTER: 'M9 3h6l5 4 2 12-4 1-2-9v10H8V11l-2 9-4-1L4 7zM9 3l3 6 3-6m-3 6v12',
  SHOES: 'M3 8l4 2 4-4 5 6 5 2 1 5H2zM3 16h18M13 9l-2 2m5 1-2 2',
  ACCESSORY: 'M5 8h14l2 13H3zM9 10V6a3 3 0 1 1 6 0v4',
};
export function Icon({ name }: { name: keyof typeof lines }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={lines[name]} />
    </svg>
  );
}
