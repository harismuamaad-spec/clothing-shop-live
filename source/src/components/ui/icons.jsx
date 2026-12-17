/** Small line icons drawn for this project, so that React is the only library needed. */
const make = (children) =>
  function Icon({ className = '', ...rest }) {
    return (
      <svg className={`icon ${className}`} viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
        {children}
      </svg>
    );
  };
const path = (d) => make(<path d={d} />);
const circled = (d) => make(<><circle cx="12" cy="12" r="9" /><path d={d} /></>);

export const IconArrowUp = path('M12 20V4M6 10l6-6 6 6');
export const IconArrowDown = path('M12 4v16M6 14l6 6 6-6');
export const IconArrowDownRight = path('M6 6l12 12M18 8v10H8');
export const IconArrowUpDown = path('M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4');
export const IconChevronLeft = path('M15 5l-7 7 7 7');
export const IconChevronRight = path('M9 5l7 7-7 7');
export const IconPlus = path('M12 5v14M5 12h14');
export const IconClose = path('M6 6l12 12M18 6L6 18');
export const IconMenu = path('M4 6h16M4 12h16M4 18h16');
export const IconCheckCircle = circled('M8 12l3 3 5-6');
export const IconErrorCircle = circled('M12 7v6M12 17h.01');
export const IconCrossCircle = circled('M9 9l6 6M15 9l-6 6');
export const IconInfo = circled('M12 11v6M12 7h.01');
export const IconWarning = path('M12 3l10 18H2zM12 10v5M12 18h.01');
export const IconSearch = make(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>);
export const IconDashboard = path('M3 3h8v10H3zM13 3h8v6h-8zM13 11h8v10h-8zM3 15h8v6H3z');
export const IconBox = path('M3 8h18v13H3zM2 3h20v5H2zM10 12h4');
export const IconBoxes = path('M3 13h8v8H3zM13 13h8v8h-8zM8 3h8v8H8z');
export const IconBoxAdd = path('M3 8h18v13H3zM2 3h20v5H2zM12 11v7M8.5 14.5h7');
export const IconReceipt = path('M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM9 8h6M9 12h6');
export const IconChart = path('M3 3v18h18M8 17v-5M13 17V7M18 17v-8');
export const IconSliders = path('M4 6h10M18 6h2M16 3v6M4 12h2M10 12h10M8 9v6M4 18h12M20 18h0M18 15v6');
export const IconShirt = path('M8 3L3 7l2 4 2-1v11h10V10l2 1 2-4-5-4c-1 3-7 3-8 0z');
export const IconBag = path('M5 8h14l1 13H4zM9 11V6a3 3 0 016 0v5');
export const IconBanknote = make(<><rect x="2" y="6" width="20" height="12" rx="1" /><circle cx="12" cy="12" r="3" /></>);
export const IconTrendUp = path('M3 17l6-6 4 4 8-8M15 7h6v6');
export const IconStar = path('M12 3l3 6 6 1-4.5 4.5 1 6.5-5.5-3-5.5 3 1-6.5L3 10l6-1z');
export const IconTrophy = path('M7 3h10v6a5 5 0 01-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 14v6M8 21h8');
export const IconDownload = path('M12 3v12M7 10l5 5 5-5M4 21h16');
export const IconUpload = path('M12 15V3M7 8l5-5 5 5M4 21h16');
export const IconSave = path('M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6');
export const IconReset = path('M4 12a8 8 0 108-8H5M8 1L5 4l3 3');
export const IconPencil = path('M4 20l1-5L16 4l4 4L9 19zM14 6l4 4');
export const IconTrash = path('M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6');
export const IconInbox = path('M3 13l3-9h12l3 9v7H3zM3 13h5l2 3h4l2-3h5');
export const IconGlobe = path('M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18');
