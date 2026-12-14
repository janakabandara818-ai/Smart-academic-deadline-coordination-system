
import { useCallback, useEffect, useState } from "react";
import { AppContext } from "./useApp";
import {
  initialModules,
  initialNotifications,
  initialUsers,
} from "../data/mockData";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5030")
  .replace(/\/+$/, "");

// Send requests to the backend
async function requestJson(path, options = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error(
      `Cannot connect to the backend. Make sure it is running at ${API_BASE}.`
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const details = Array.isArray(data.details)
      ? data.details.map((item) => item.message).join("; ")
      : "";

    throw new Error(
      details || data.error || `API request failed (${response.status}).`
    );
  }

  return data;
}

export function AppProvider({ children }) {
  const [role, setRole] = useState("Lecturer");

  // Deadlines are loaded from the backend
  const [deadlines, setDeadlines] = useState([]);
  const [modules, setModules] = useState(initialModules);

  const [users, setUsers] = useState(initialUsers);

  const [notifications, setNotifications] = useState(
    initialNotifications
  );

  const [proposal, setProposal] = useState(null);

  // API loading and error states
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [preferences, setPreferences] = useState({
    email: true,
    deadlineUpdates: true,
    weeklySummary: false,
  });

  const [toast, setToast] = useState("");

  const [systemSettings, setSystemSettings] = useState({
    academicYear: "2026/2027",
    semester: "Semester 1",
    reminders: true,
  });

  const notify = (message) => {
    setToast(message);
  };

  // GET deadlines and modules from backend
  const reloadData = useCallback(async () => {
    setIsLoading(true);
    setApiError("");

    try {
      const [deadlineData, moduleData] = await Promise.all([
        requestJson("/api/deadlines"),
        requestJson("/api/modules"),
      ]);

      setDeadlines(deadlineData.deadlines);
      setModules(moduleData.modules);
    } catch (error) {
      setApiError(error.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load backend data when application starts
  useEffect(() => {
    reloadData();
  }, [reloadData]);

  // POST new deadline to backend
  const addDeadline = async (draft) => {
    const data = await requestJson("/api/deadlines", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        moduleId: draft.moduleId,
        title: draft.title.trim(),
        type: draft.type,
        complexity: draft.complexity,
        date: draft.date,
        time: "23:59",
      }),
    });

    const newDeadline = data.deadline;

    // Update frontend after successful save
    setDeadlines((items) =>
      [
        ...items.filter(
          (item) => item.id !== newDeadline.id
        ),
        newDeadline,
      ].sort((a, b) =>
        `${a.date}${a.time}`.localeCompare(
          `${b.date}${b.time}`
        )
      )
    );

    // Add local notification
    setNotifications((items) => [
      {
        id: crypto.randomUUID(),
        title: "New deadline coordinated",
        message: `${newDeadline.moduleId} · ${newDeadline.title} is scheduled for ${newDeadline.date}. Saved in the local backend. No external messages were sent.`,
        category: "Deadlines",
        read: false,
        time: "Just now",
      },
      ...items,
    ]);

    setProposal(null);

    notify("Deadline saved successfully!");

    return newDeadline;
  };

  return (
    <AppContext.Provider
      value={{
        role,
        setRole,

        deadlines,
        setDeadlines,

        modules,
        setModules,

        users,
        setUsers,

        notifications,
        setNotifications,

        proposal,
        setProposal,

        preferences,
        setPreferences,

        systemSettings,
        setSystemSettings,

        toast,
        setToast,
        notify,

        addDeadline,

        isLoading,
        apiError,
        reloadData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
