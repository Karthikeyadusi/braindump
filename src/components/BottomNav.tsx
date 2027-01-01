export type PrimaryNavItem = "home" | "history" | "settings";

interface BottomNavProps {
  activeItem: PrimaryNavItem;
  onNavigate: (item: PrimaryNavItem) => void;
}

const NAV_ITEMS: Array<{ id: PrimaryNavItem; label: string }> = [
  { id: "home", label: "Home" },
  { id: "history", label: "History" },
  { id: "settings", label: "Settings" },
];

function NavIcon({ item }: { item: PrimaryNavItem }) {
  if (item === "home") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3.5 10.5 12 3.5l8.5 7" />
        <path d="M5.5 9.5v10h5v-6h3v6h5v-10" />
      </svg>
    );
  }

  if (item === "history") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" />
        <path d="M3.5 4.5v4h4" />
        <path d="M12 7.5V12l3 1.8" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 7h10" />
      <path d="M18 7h2" />
      <circle cx="16" cy="7" r="2" />
      <path d="M4 12h2" />
      <path d="M10 12h10" />
      <circle cx="8" cy="12" r="2" />
      <path d="M4 17h10" />
      <path d="M18 17h2" />
      <circle cx="16" cy="17" r="2" />
    </svg>
  );
}

export default function BottomNav({ activeItem, onNavigate }: BottomNavProps) {
  return (
    <div className="bottom-nav-shell">
      <nav className="bottom-nav" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const isActive = item.id === activeItem;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-item ${
                isActive ? "bottom-nav-item--active" : ""
              }`}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <span className="bottom-nav-icon" aria-hidden="true">
                <NavIcon item={item.id} />
              </span>
              <span className="bottom-nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
