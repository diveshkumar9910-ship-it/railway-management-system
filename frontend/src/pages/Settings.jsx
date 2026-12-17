
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function Settings({ user }) {
  const [paymentStatus, setPaymentStatus] = useState("Pending");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    const { data, error } = await supabase
      .from("app_settings")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      alert("Settings Load Error: " + error.message);
    } else if (data) {
      setPaymentStatus(data.default_payment_status);
    }

    setLoading(false);
  };

  const saveSettings = async () => {
    setSaving(true);

    const { error } = await supabase
      .from("app_settings")
      .upsert(
        {
          user_id: user.id,
          default_payment_status: paymentStatus,
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_id" }
      );

    setSaving(false);

    if (error) {
      alert("Settings Save Error: " + error.message);
    } else {
      alert("Settings Saved Successfully!");
    }
  };

  if (loading) {
    return <h2>Loading Settings...</h2>;
  }

  return (
    <div style={{ padding: "25px" }}>
      <h2>Settings</h2>
      <p>Manage your Railway Booking System settings.</p>

      <div
        style={{
          background: "#fff",
          padding: "25px",
          borderRadius: "10px",
          maxWidth: "600px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.08)"
        }}
      >
        <h3>Booking Settings</h3>

        <div style={{ marginBottom: "20px" }}>
          <label>Default Payment Status</label>

          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            style={{
              display: "block",
              width: "100%",
              padding: "12px",
              marginTop: "8px"
            }}
          >
            <option value="Pending">Pending</option>
            <option value="Received">Received</option>
            <option value="Partial">Partial</option>
          </select>
        </div>

        <button
          onClick={saveSettings}
          disabled={saving}
          style={{
            background: "#2563eb",
            color: "white",
            padding: "12px 25px",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer"
          }}
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      <div
        style={{
          background: "#fff",
          padding: "25px",
          borderRadius: "10px",
          maxWidth: "600px",
          marginTop: "20px"
        }}
      >
        <h3>Admin Profile</h3>
        <p>
          <strong>Email:</strong> {user.email}
        </p>
        <p>
          <strong>Account ID:</strong> {user.id}
        </p>
      </div>
    </div>
  );
}

export default Settings;
