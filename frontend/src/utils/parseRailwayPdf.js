
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

// Convert different date formats into YYYY-MM-DD
function convertDate(dateText) {
  if (!dateText) return "";

  const months = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    may: "05",
    jun: "06",
    jul: "07",
    aug: "08",
    sep: "09",
    sept: "09",
    oct: "10",
    nov: "11",
    dec: "12"
  };

  const value = dateText.trim();

  // 2026-12-24
  let match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (match) {
    const [, year, month, day] = match;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  // 31-Oct-2026 OR 24 Dec, 2026 OR 24-Dec-2026
  match = value.match(
    /^(\d{1,2})[-/\s]+([A-Za-z]{3,4})[,]?[-/\s]+(\d{4})$/
  );

  if (match) {
    const [, day, month, year] = match;
    const monthNumber = months[month.toLowerCase()];

    if (!monthNumber) return "";

    return `${year}-${monthNumber}-${day.padStart(2, "0")}`;
  }

  // Dec 24, 2026
  match = value.match(
    /^([A-Za-z]{3,4})\s+(\d{1,2}),?\s+(\d{4})$/
  );

  if (match) {
    const [, month, day, year] = match;
    const monthNumber = months[month.toLowerCase()];

    if (!monthNumber) return "";

    return `${year}-${monthNumber}-${day.padStart(2, "0")}`;
  }

  return "";
}

function extractPdfDate(text) {
  const match = text.match(
    /\b\d{1,2}[-/\s]+[A-Za-z]{3,4}[,]?\s*[-/\s]+\d{4}\b/
  );

  return match ? convertDate(match[0]) : "";
}

// Extract Railway ticket information
function parseRailwayTicket(text) {
  const pnrMatch = text.match(
    /\bPNR\b[\s\S]{0,200}?(\d{10})/i
  );

  const trainMatch = text.match(
    /\b(\d{5})\s*\/\s*[A-Z]/i
  );

  const classMatch = text.match(
    /\b(EC|SL|2A|3A|3E|1A|CC|2S)\b/i
  );

  // From and To
  const stationBlock = text.match(
    /Booked\s+from([\s\S]*?)Start\s+Date/i
  );

  const stationMatches =
    stationBlock?.[1]?.match(
      /[A-Z][A-Z .'-]*\([A-Z]{2,5}\)/g
    ) || [];

  const from = stationMatches.length
    ? stationMatches[0].trim()
    : "";

  const to = stationMatches.length
    ? stationMatches[stationMatches.length - 1].trim()
    : "";

  // Journey date and departure time
  const journeyMatch = text.match(
    /Start\s+Date\*?\s+(\d{1,2}-[A-Za-z]{3,4}-\d{4})\s+Departure\*?\s+(\d{1,2}:\d{2})/i
  );

  // Booking date
 const bookingMatch = text.match(
  /Booking\s+Date[\s\S]{0,100}?(\d{1,2}[-/\s]+[A-Za-z]{3,4},?[-/\s]+\d{4})/i
);

  // Total Fare
  const fareMatch = text.match(
    /Total\s+Fare\s*\(all\s+inclusive\)\s+([\d,]+(?:\.\d{1,2})?)/i
  );

  // Current Status: CNF, RAC, WL etc.
  const statusBlock = text.match(
    /Current\s+Status\s+([\s\S]{0,100})/i
  );

  const statusText = statusBlock?.[1] || "";

  let status = "Other";

  if (/\bCNF\b/i.test(statusText)) {
    status = "Confirmed";
  } else if (/\bRAC\b/i.test(statusText)) {
    status = "RAC";
  } else if (/\b(WL|RLWL|PQWL|RSWL)\b/i.test(statusText)) {
    status = "Waiting";
  }

  // Passenger details
const passengerBlock = text.match(
  /Passenger\s+Details\s*#?\s*Name([\s\S]*?)(?:Acronyms:|$)/i
);

const passengers = [];

if (passengerBlock) {
  const passengerRegex =
    /(\d+)\.\s+([A-Z][A-Z .'-]*?)\s+(\d{1,3})\s+([MFO])(?=\s|$)/g;

  let match;

  while ((match = passengerRegex.exec(passengerBlock[1])) !== null) {
    passengers.push({
      name: match[2].trim(),
      age: match[3],
      gender:
        match[4].toUpperCase() === "M"
          ? "Male"
          : match[4].toUpperCase() === "F"
          ? "Female"
          : "Other"
    });
  }
}

  return {
    pnr: pnrMatch?.[1] || "",
    trainNo: trainMatch?.[1] || "",
    classType: classMatch?.[1]?.toUpperCase() || "",
    status,
    from,
    to,
    journeyDate: convertDate(journeyMatch?.[1]),
    journeyTime: journeyMatch?.[2] || "",
    bookingDate: convertDate(bookingMatch?.[1]),
    ticketAmount: fareMatch?.[1]?.replace(/,/g, "") || "",
    passengers
  };
}

// Extract Air ticket information
function parseAirTicket(text) {
  // Booking Reference
  const pnrMatch = text.match(
    /Booking\s+Reference\s*[:#]?\s*([A-Z0-9]{6,14})/i
  );

  // Flight number
  let flightMatch = text.match(
    /\b(?:Limited|Airlines|Airways)\s+(\d{2,4})\b/i
  );

  if (!flightMatch) {
    flightMatch = text.match(
      /\bFlight\s*(?:No\.?|Number)?\s*[:#]?\s*([A-Z]{0,2}\d{2,4})\b/i
    );
  }

  // From and To
  const routeMatch = text.match(
    /([A-Za-z][A-Za-z .'-]*?)\s*\(([A-Z]{3})\)\s*(?:→|->|to)\s*([A-Za-z][A-Za-z .'-]*?)\s*\(([A-Z]{3})\)/i
  );

  const from = routeMatch?.[1]?.trim() || "";
  const to = routeMatch?.[3]?.trim() || "";

  // Departure date
  const routePosition = routeMatch ? routeMatch.index + routeMatch[0].length : 0;
  const afterRoute = text.slice(routePosition);

  const dateMatch = afterRoute.match(
    /(\d{1,2}\s+[A-Za-z]{3,4},?\s+\d{4})/
  );

  const journeyDate = dateMatch
    ? convertDate(dateMatch[1])
    : extractPdfDate(text);

  // Departure time from Flight Details
  const flightDetails = text.match(
    /Flight\s+Details([\s\S]{0,500})/i
  );

  const timeMatch = flightDetails?.[1]?.match(
    /\b([01]?\d|2[0-3]):[0-5]\d\b/
  );

  // Class
  const classMatch = text.match(
    /\b(Economy|Business|First)\s*\(([A-Z])\)/i
  );

  const classType = classMatch
    ? `${classMatch[1]} (${classMatch[2]})`
    : "";

  // Booking status
  let status = "Other";

  if (/\bCONFIRMED\b/i.test(text)) {
    status = "Confirmed";
  } else if (/\bCANCELLED\b/i.test(text)) {
    status = "Cancelled";
  } else if (/\bWAITLISTED\b/i.test(text)) {
    status = "Waiting";
  }

  // Passenger name
  // const passengerMatch = text.match(
  //   /\bName\s*:\s*([A-Za-z][A-Za-z .'-]+)/i
  // );

  const passengerMatch = text.match(
  /\bName\s*:\s*(.+?)(?=\s+(?:Type|Frequent Flyer)\s*:)/i
);

  const passengers = passengerMatch
    ? [
        {
          name: passengerMatch[1].trim(),
          age: "",
          gender: ""
        }
      ]
    : [];

  // Total amount
  const fareMatch = text.match(
    /\bTotal\s+[$₹]?\s*([\d,]+(?:\.\d{1,2})?)/i
  );

  return {
    pnr: pnrMatch?.[1] || "",
    trainNo: flightMatch?.[1] || "",
    classType,
    status,
    from,
    to,
    journeyDate,
    journeyTime: timeMatch?.[0] || "",
    bookingDate: "",
    ticketAmount: fareMatch?.[1]?.replace(/,/g, "") || "",
    passengers
  };
}

// Main PDF parser
export async function parseRailwayPdf(file) {
  if (!file || file.type !== "application/pdf") {
    throw new Error("Please select a valid PDF file.");
  }

  const buffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(buffer)
  }).promise;

  let text = "";

  for (
    let pageNumber = 1;
    pageNumber <= pdf.numPages;
    pageNumber++
  ) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    text +=
      content.items
        .map((item) => item.str)
        .filter(Boolean)
        .join(" ") + " ";
  }

  const normalized = text.replace(/\s+/g, " ").trim();

  if (!normalized) {
    throw new Error(
      "PDF text could not be read. This PDF may require OCR."
    );
  }

  // Identify ticket format
  const isRailway =
    /Electronic Reservation Slip|Booked\s+from|Train\s+No\.?\/Name/i.test(
      normalized
    );

  const isAir =
    /Flight\s+Details|Booking\s+Reference|Itinerary\s*#/i.test(
      normalized
    ) &&
    /Passenger\s+Information|Airlines|Airways|Flight\s+Details/i.test(
      normalized
    );

  let result;

  if (isRailway) {
    result = parseRailwayTicket(normalized);
  } else if (isAir) {
    result = parseAirTicket(normalized);
  } else {
    throw new Error(
      "Unsupported ticket format. Railway or Air ticket PDF required."
    );
  }

  return {
    ...result,
    extractedText: normalized
  };
}
