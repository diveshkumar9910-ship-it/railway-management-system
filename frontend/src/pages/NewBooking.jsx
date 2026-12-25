
import { parseRailwayPdf } from "../utils/parseRailwayPdf";
import { supabase } from "../lib/supabase";
import { useState } from "react";

const today = new Date().toLocaleDateString("en-CA");

function NewBooking({ user }) {
  const [passengers, setPassengers] = useState([
  { name: "", age: "", gender: "" }
]);

  const [form, setForm] = useState({
    // trainNo: "",
    // trainName: "",
    orderNo: "",
    trainNo: "",
    classType: "SL",
    status: "Confirmed",
    from: "",
    to: "",
    journeyDate: "",
    journeyTime: "",
    bookingDate: today,
    pnr: "",
    ticketAmount: "",
    serviceCharges: "",
    paymentStatus: "Pending",
    companyName: "",
    remarks: ""
  });

  const [savedBooking, setSavedBooking] = useState(null);
const [saving, setSaving] = useState(false);
const [pdfLoading, setPdfLoading] = useState(false);
const [pdfFileName, setPdfFileName] = useState("");


const handlePdfUpload = async (e) => {
  const file = e.target.files?.[0];

  if (!file) return;

  setPdfLoading(true);

  try {
    const data = await parseRailwayPdf(file);

    console.log("PDF PARSER DATA:", data);
    console.log("PDF EXTRACTED TEXT:", data.extractedText);

    // Available details will be filled.
    // Missing details will remain blank.
    setForm((prev) => ({
      ...prev,
      trainNo: data.trainNo || "",
      classType: data.classType || "",
      status: data.status || "",
      from: data.from || "",
      to: data.to || "",
      journeyDate: data.journeyDate || "",
      journeyTime: data.journeyTime || "",
      bookingDate: data.bookingDate || "",
      pnr: data.pnr || "",
      ticketAmount:
        data.ticketAmount !== undefined &&
        data.ticketAmount !== null
          ? String(data.ticketAmount)
          : ""
    }));

    if (Array.isArray(data.passengers) && data.passengers.length > 0) {
      setPassengers(
        data.passengers.map((p) => ({
          name: p.name || "",
          age:
            p.age !== undefined && p.age !== null
              ? String(p.age)
              : "",
          gender: p.gender || ""
        }))
      );
    } else {
      setPassengers([
        {
          name: "",
          age: "",
          gender: ""
        }
      ]);
    }

    setPdfFileName(file.name);

    alert(
      "PDF details extracted successfully!\nPlease review the available details and fill in any missing information."
    );

  } catch (error) {
    console.error("PDF Reading Error:", error);
    setPdfFileName("");
    alert("PDF Reading Error:\n" + error.message);

  } finally {
    setPdfLoading(false);
    e.target.value = "";
  }
};


const updateForm = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const updatePassenger = (index, field, value) => {
    const updated = [...passengers];
    updated[index][field] = value;
    setPassengers(updated);
  };

  const addPassenger = () => {
  setPassengers([
    ...passengers,
    { name: "", age: "", gender: "" }
  ]);
};

  const removePassenger = (index) => {
    if (passengers.length === 1) return;
    setPassengers(passengers.filter((_, i) => i !== index));
  };

  const ticketAmount = Number(form.ticketAmount) || 0;
  const serviceCharges = Number(form.serviceCharges) || 0;
  const finalAmount = ticketAmount + serviceCharges;

  const handleSubmit = async (e) => {
  e.preventDefault();

  if (!user?.id) {
    alert("User login not found. Please login again.");
    return;
  }

  if (!form.orderNo.trim()) {
    alert("Please enter Order Number.");
    return;
  }

  if (passengers.some(p => !p.name.trim() || !p.age)) {
    alert("Please fill all passenger details.");
    return;
  }

  setSaving(true);
  setSavedBooking(null);

  // Step 1: Save Booking
  const bookingData = {
    user_id: user.id,
    passenger_name: passengers[0].name.trim(),
    order_no: form.orderNo.trim(),
    train_no: form.trainNo,
    class_type: form.classType,
    ticket_status: form.status,
    from_station: form.from,
    to_station: form.to,
    journey_date: form.journeyDate,
    journey_time: form.journeyTime || null,
    booking_date: form.bookingDate || today,
    pnr: form.pnr,
    ticket_amount: ticketAmount,
    service_charges: serviceCharges,
    final_amount: finalAmount,
    payment_status: form.paymentStatus,
    company_name: form.companyName,
    remarks: form.remarks
  };

  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .insert(bookingData)
    .select("id")
    .single();

  if (bookingError) {
    setSaving(false);
    alert("Booking Save Error: " + bookingError.message);
    return;
  }

  // Step 2: Save All Passengers
  const passengerData = passengers.map(p => ({
    user_id: user.id,
    booking_id: booking.id,
    passenger_name: p.name.trim(),
    age: Number(p.age),
    gender: p.gender
  }));

  const { error: passengerError } = await supabase
    .from("passengers")
    .insert(passengerData);

  if (passengerError) {
    // Passenger save fail hone par booking delete karne ki koshish
    await supabase
      .from("bookings")
      .delete()
      .eq("id", booking.id);

    setSaving(false);
    alert("Passenger Save Error: " + passengerError.message);
    return;
  }


// Step 3: Success
const savedData = {
  ...form,
  passengers,
  totalPassengers: passengers.length,
  finalAmount
};

setSavedBooking(savedData);

// Reset all form fields
setForm({
  orderNo: "",
  trainNo: "",
  classType: "SL",
  status: "Confirmed",
  from: "",
  to: "",
  journeyDate: "",
  journeyTime: "",
  bookingDate: today,
  pnr: "",
  ticketAmount: "",
  serviceCharges: "",
  paymentStatus: "Pending",
  companyName: "",
  remarks: ""
});

// Reset passengers
setPassengers([
  { name: "", age: "", gender: "Male" }
]);

// Reset PDF filename
setPdfFileName("");

setSaving(false);

alert("Booking Saved Successfully! Form is ready for next booking.");

};

  return (
    <main className="main-content">
      <header className="topbar">
        <div>
          <h1>New Booking</h1>
          <p>Create a new railway booking order</p>
        </div>
      </header>

      {/* <form className="booking-form" onSubmit={handleSubmit}>

        <h2>Passenger Details</h2> */}
        <form className="booking-form" onSubmit={handleSubmit}>

  {/* PDF Upload Section */}
  <h2>Upload Railway Ticket PDF</h2>

  <div className="pdf-upload-box">
    <label>
      Select Railway Ticket PDF
      <input
        type="file"
        accept="application/pdf,.pdf"
        onChange={handlePdfUpload}
        disabled={pdfLoading || saving}
      />
    </label>

    {pdfLoading && (
      <p>Reading PDF and extracting details...</p>
    )}

    {pdfFileName && !pdfLoading && (
      <p className="success-message">
        PDF Selected: {pdfFileName}
      </p>
    )}

    <small>
      Upload your railway ticket PDF. Booking details will be filled automatically.
      Order Number and Service Charges must be entered manually.
    </small>
  </div>

  <h2>Passenger Details</h2>

        {passengers.map((passenger, index) => (
          <div className="passenger-box" key={index}>
            <div className="passenger-heading">
              <h3>Passenger {index + 1}</h3>

              <button
                type="button"
                className="remove-btn"
                onClick={() => removePassenger(index)}
              >
                Remove
              </button>
            </div>

            <div className="form-grid">
              <label>
                Passenger Name *
                <input
                  value={passenger.name}
                  onChange={e =>
                    updatePassenger(index, "name", e.target.value)
                  }
                  placeholder="Enter passenger name"
                  required
                />
              </label>

              <label>
                Age *
                <input
                  type="number"
                  min="0"
                  max="120"
                  value={passenger.age}
                  onChange={e =>
                    updatePassenger(index, "age", e.target.value)
                  }
                  placeholder="Enter age"
                  required
                />
              </label>

              <label>
                Gender
                <select
  value={passenger.gender}
  onChange={e =>
    updatePassenger(index, "gender", e.target.value)
  }
  required
>
  <option value="">Select Gender</option>
  <option value="Male">Male</option>
  <option value="Female">Female</option>
  <option value="Other">Other</option>
</select>
              </label>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="add-btn"
          onClick={addPassenger}
        >
          + Add Passenger
        </button>

        <h2>Train Details</h2>

        <div className="form-grid">
          {/* <label>
            Train Number *
            <input
              name="trainNo"
              value={form.trainNo}
              onChange={updateForm}
              placeholder="Train number"
              required
            />
          </label>

          <label>
            Train Name
            <input
              name="trainName"
              value={form.trainName}
              onChange={updateForm}
              placeholder="Train name"
            />
          </label> */}
<label>
  Order Number *
  <input
    name="orderNo"
    value={form.orderNo}
    onChange={updateForm}
    placeholder="Enter your order number"
    required
  />
</label>

<label>
  Train Number *
  <input
    name="trainNo"
    value={form.trainNo}
    onChange={updateForm}
    placeholder="Enter train number"
    required
  />
</label>
          {/* <label>
            Class *
            <select name="classType" value={form.classType}
              onChange={updateForm}>
              <option>SL</option>
              <option>2S</option>
              <option>3A</option>
              <option>2A</option>
              <option>1A</option>
              <option>CC</option>
              <option>EC</option>
              <option>3E</option>
            </select>
          </label> */}

<label>
  Class *
  <input
    name="classType"
    value={form.classType}
    onChange={updateForm}
    placeholder="Enter class (SL, 3A, Economy, etc.)"
    required
  />
</label>
          <label>
            Ticket Status
            <select name="status" value={form.status}
              onChange={updateForm}>
              <option>Confirmed</option>
              <option>RAC</option>
              <option>Waiting</option>
              <option>Other</option>
            </select>
          </label>

          <label>
            From *
            <input name="from" value={form.from}
              onChange={updateForm} placeholder="Source station"
              required />
          </label>

          <label>
            To *
            <input name="to" value={form.to}
              onChange={updateForm} placeholder="Destination station"
              required />
          </label>

          <label>
            Journey Date *
            <input type="date" name="journeyDate"
              value={form.journeyDate} onChange={updateForm}
              required />
          </label>

          <label>
            Journey Time
            <input type="time" name="journeyTime"
              value={form.journeyTime} onChange={updateForm} />
          </label>

          <label>
            Booking Date
            <input type="date" name="bookingDate"
              value={form.bookingDate} onChange={updateForm} />
          </label>

          <label>
            PNR Number *
            <input name="pnr" value={form.pnr}
              onChange={updateForm} placeholder="Enter PNR"
              maxLength="30" required />
          </label>
        </div>

        <h2>Payment Details</h2>

        <div className="form-grid">
          <label>
            Total Ticket Amount (₹) *
            <input type="number" min="0" step="0.01"
              name="ticketAmount" value={form.ticketAmount}
              onChange={updateForm} required />
          </label>

          <label>
            Service Charges (₹)
            <input type="number" min="0" step="0.01"
              name="serviceCharges" value={form.serviceCharges}
              onChange={updateForm} />
          </label>

          <label>
            Payment Status
            <select name="paymentStatus"
              value={form.paymentStatus} onChange={updateForm}>
              <option>Pending</option>
              <option>Received</option>
              <option>Partial</option>
            </select>
          </label>

          <label>
            Company Name
            <input name="companyName" value={form.companyName}
              onChange={updateForm} placeholder="Company name" />
          </label>
        </div>

        <div className="amount-box">
          <p>Ticket Amount: ₹{ticketAmount.toFixed(2)}</p>
          <p>Service Charges: ₹{serviceCharges.toFixed(2)}</p>
          <h2>Final Amount: ₹{finalAmount.toFixed(2)}</h2>
        </div>

        <label className="remarks-label">
          Remarks / Other Details
          <textarea
            name="remarks"
            value={form.remarks}
            onChange={updateForm}
            placeholder="Write additional information..."
            rows="4"
          />
        </label>

        {/* <button type="submit" className="save-btn">
          Save Booking Preview
        </button> */}
        <button
  type="submit"
  className="save-btn"
  disabled={saving}
>
  {saving ? "Saving Booking..." : "Save Booking"}
</button>

      </form>

      {savedBooking && (
        <div className="booking-preview">
          <h2>Booking Preview Created!</h2>
          <p>Order No: {savedBooking.orderNo}</p>
          <p>PNR: {savedBooking.pnr}</p>
          <p>Passengers: {savedBooking.totalPassengers}</p>
          <p>Final Amount: ₹{savedBooking.finalAmount.toFixed(2)}</p>
          <p>Passenger Names: {savedBooking.passengers.map(p => p.name).join(", ")}</p>
        </div>
      )}
    </main>
  );
}

export default NewBooking;
