// אייקונים קטנים, מצוירים בקוד (SVG), כדי לא להוסיף ספרייה חיצונית.
// הם מקבלים את הצבע של הטקסט שלידם. aria-hidden: קורא מסך מדלג עליהם, כי המילים שלידם אומרות הכול
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

const PATHS = {
  phone: ['M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2'],
  calendar: ['M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2', 'M16 3v4', 'M8 3v4', 'M4 11h16'],
  plus: [circle(12, 12, 9), 'M9 12h6', 'M12 9v6'],
  search: [circle(10, 10, 7), 'M21 21l-6 -6'],
  inbox: ['M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2', 'M7 11l5 5l5 -5', 'M12 4v12'],
  alarm: [circle(12, 13, 7), 'M12 10v3h2', 'M7 4l-2.75 2', 'M17 4l2.75 2'],
  check: [circle(12, 12, 9), 'M9 12l2 2l4 -4'],
  message: ['M3 20l1.3 -3.9a9 8 0 1 1 3.4 2.9l-4.7 1'],
  user: [circle(12, 7, 4), 'M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2'],
  edit: ['M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4', 'M13.5 6.5l4 4'],
  save: ['M6 4h10l4 4v10a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2', 'M10 14a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M14 4v4h-6v-4'],
  pin: [circle(12, 11, 3), 'M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0z'],
  left: ['M15 6l-6 6l6 6'],
  right: ['M9 6l6 6l-6 6'],
  mic: ['M9 5a3 3 0 0 1 6 0v5a3 3 0 0 1 -6 0z', 'M5 10a7 7 0 0 0 14 0', 'M8 21h8', 'M12 17v4'],
  add: ['M12 5v14', 'M5 12h14'],
  camera: ['M5 7h1a2 2 0 0 0 2 -2a1 1 0 0 1 1 -1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2', circle(12, 13, 3)],
}

export type IconName = keyof typeof PATHS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name].map((d) => <path key={d} d={d} />)}
    </svg>
  )
}
