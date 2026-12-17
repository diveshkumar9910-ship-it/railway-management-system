
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import AllBookings from "./pages/AllBookings";
import CancelledTickets from "./pages/CancelledTickets";
import CancelTicket from "./pages/CancelTicket";
import Sidebar from "./components/Sidebar";
import NewBooking from "./pages/NewBooking";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Payments from "./pages/Payments";
import Refunds from "./pages/Refunds";
import Settings from "./pages/Settings";
import Reports from "./pages/Reports";

function App() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [currentPage, setCurrentPage] = useState("new-booking");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        setChecking(false);
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  if (checking) {
    return <div className="loading-screen">Checking Login...</div>;
  }

  if (!session) {
    return <Login onLogin={setSession} />;
  }


  const renderPage = () => {
  if (currentPage === "dashboard") {
    return <Dashboard user={session.user} />;
  }

  if (currentPage === "all-bookings") {
    return <AllBookings user={session.user} />;
  }
if (currentPage === "cancelled") {
  return <CancelledTickets user={session.user} />;
}
if (currentPage === "cancel-ticket") {
  return <CancelTicket user={session.user} />;
}
if (currentPage === "payments") {
  return <Payments user={session.user} />;
}
if (currentPage === "refunds") {
  return <Refunds user={session.user} />;
}
if (currentPage === "settings") {
  return <Settings user={session.user} />;
}
if (currentPage === "reports") {
  return <Reports user={session.user} />;
}
  if (currentPage === "new-booking") {
    return <NewBooking user={session.user} />;
  }

  return <h2 style={{ padding: "25px" }}>
    Page coming soon...
  </h2>;
};
//   const renderPage = () => {
//   if (currentPage === "all-bookings") {
//     return <AllBookings user={session.user} />;
//   }

//   if (currentPage === "new-booking") {
//     return <NewBooking user={session.user} />;
//   }

//   return <h2 style={{ padding: "25px" }}>
//     {currentPage} page coming soon...
//   </h2>;
// };
// const renderPage = () => {
//   if (currentPage === "all-bookings") {
//     return <AllBookings user={session.user} />;
//   }

//   return <NewBooking user={session.user} />;
// };

  // return (
  //   <div className="app-layout">
  //     <Sidebar />
  //     <div className="app-main">
  //       <div className="user-bar">
  //         <span>{session.user.email}</span>
  //         <button onClick={handleLogout}>Logout</button>
  //       </div>

  //       <NewBooking user={session.user} />
  //     </div>
  //   </div>
  // );

  return (
  <div className="app-layout">
    <Sidebar
  currentPage={currentPage}
  setCurrentPage={setCurrentPage}
/>
    <div className="app-main">
      <div className="user-bar">
        <span>{session.user.email}</span>
        <button onClick={handleLogout}>Logout</button>
      </div>

      {renderPage()}
    </div>
  </div>
);
}

export default App;
