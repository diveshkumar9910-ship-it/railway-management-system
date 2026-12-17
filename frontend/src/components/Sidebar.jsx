
function Sidebar({ currentPage, setCurrentPage }) {
  const menuItems = [
    { id: "dashboard", label: "Dashboard" },
    { id: "new-booking", label: "New Booking" },
    { id: "all-bookings", label: "All Bookings" },
    { id: "cancelled", label: "Cancelled Tickets" },
    { id: "cancel-ticket", label: "Cancel Ticket" },
    { id: "payments", label: "Payments" },
    { id: "refunds", label: "Refunds" },
    { id: "settings", label: "Settings" },
    { id: "reports", label: "Reports & Analytics" },
  ];

  return (
    <aside className="sidebar">
      <h2>🚆 RailManager</h2>

      <nav>
        {menuItems.map((item) => (
          <a
            key={item.id}
            href="#"
            className={currentPage === item.id ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setCurrentPage(item.id);
            }}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="sidebar-footer">
        Railway Management System
      </div>
    </aside>
  );
}

export default Sidebar;
