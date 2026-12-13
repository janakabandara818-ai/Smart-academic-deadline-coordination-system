
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, CheckCircle2, Info } from "lucide-react";
import { useApp } from "../context/useApp";
import { DEMO_TODAY } from "../data/mockData";
import { PageHeading } from "../components/UI";

export default function DeadlinePlanner() {
  const {
    modules,
    proposal,
    setProposal,
    addDeadline,
    isLoading,
    apiError,
  } = useApp();

  const navigate = useNavigate();

  const [form, setForm] = useState(
    proposal || {
      moduleId: modules[0]?.id || "",
      title: "",
      type: "Project",
      complexity: "High",
      date: "2026-11-14",
    }
  );

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Set the first module after modules load from the API
  useEffect(() => {
    if (modules.length > 0) {
      setForm((current) => {
        if (current.moduleId) {
          return current;
        }

        return {
          ...current,
          moduleId: modules[0].id,
        };
      });
    }
  }, [modules]);

  // Update form values
  const update = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
  };

  // Save the deadline to the backend
  const submit = async (event) => {
    event.preventDefault();

    if (submitting) return;

    const cleanTitle = form.title.trim();

    // Validate required fields
    if (!cleanTitle || !form.moduleId || !form.date) {
      setError("Please complete all required fields.");
      return;
    }

    if (cleanTitle.length < 3) {
      setError(
        "Assignment title must contain at least 3 characters."
      );
      return;
    }

    if (!modules.some((item) => item.id === form.moduleId)) {
      setError("Please select a valid module.");
      return;
    }

    if (form.date < DEMO_TODAY) {
      setError(
        "Choose a date on or after November 7, 2026, the demo reference date."
      );
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const deadlineData = {
        moduleId: form.moduleId,
        title: cleanTitle,
        type: form.type,
        complexity: form.complexity,
        date: form.date,
      };

      // POST /api/deadlines through AppContext
      await addDeadline(deadlineData);

      // Clear proposal after successful save
      setProposal(null);

      // Open the unified deadline calendar
      navigate("/calendar");
    } catch (err) {
      setError(
        err.message ||
          "Failed to save deadline. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeading
        icon={CalendarDays}
        title="Plan a New Deadline"
        description="Create an assignment deadline and save it to the local demo system."
      />

      <div className="planner-layout">
        <form
          id="deadline-planner-form"
          className="planner-form"
          onSubmit={submit}
        >
          <label>
            Module / course <span className="required">*</span>

            <select
              name="moduleId"
              value={form.moduleId}
              onChange={update}
              required
              disabled={submitting || isLoading}
            >
              <option value="" disabled>
                {isLoading
                  ? "Loading modules..."
                  : "Select a module"}
              </option>

              {modules.map((module) => (
                <option key={module.id} value={module.id}>
                  {module.id} – {module.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Assignment title <span className="required">*</span>

            <input
              name="title"
              value={form.title}
              onChange={update}
              placeholder="Group Project – System Design"
              required
              minLength={3}
              maxLength={120}
              disabled={submitting}
            />
          </label>

          <div className="form-row">
            <label>
              Assignment type <span className="required">*</span>

              <select
                name="type"
                value={form.type}
                onChange={update}
                disabled={submitting}
              >
                {[
                  "Project",
                  "Assignment",
                  "Lab",
                  "Quiz",
                ].map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Complexity (workload){" "}
              <span className="required">*</span>

              <select
                name="complexity"
                value={form.complexity}
                onChange={update}
                disabled={submitting}
              >
                {["Low", "Medium", "High"].map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Proposed deadline <span className="required">*</span>

            <input
              type="date"
              name="date"
              min={DEMO_TODAY}
              value={form.date}
              onChange={update}
              required
              disabled={submitting}
            />
          </label>

          {(error || apiError) && (
            <p className="form-error" role="alert">
              {error || apiError}
            </p>
          )}

          <p className="helper">
            Sprint 2 demo · Deadlines are saved in the
            local backend. No changes are published to Moodle.
          </p>
        </form>

        <div className="planner-aside">
          <aside className="next-steps">
            <h2>
              <Info size={19} />
              What happens next?
            </h2>

            <ol>
              <li>
                <span>1</span>
                <div>
                  <strong>Validate deadline</strong>
                  <p>
                    Check the assignment details and
                    proposed date.
                  </p>
                </div>
              </li>

              <li>
                <span>2</span>
                <div>
                  <strong>Save deadline</strong>
                  <p>
                    Store the deadline through the
                    backend API.
                  </p>
                </div>
              </li>

              <li>
                <span>3</span>
                <div>
                  <strong>View updated deadlines</strong>
                  <p>
                    See the new deadline in the unified
                    calendar. No external messages are sent.
                  </p>
                </div>
              </li>
            </ol>
          </aside>

          <button
            className="button primary full"
            form="deadline-planner-form"
            type="submit"
            disabled={submitting || isLoading || modules.length === 0}
          >
            <CheckCircle2 size={18} />
            {submitting
              ? "Saving deadline..."
              : "Save sample deadline"}
          </button>
        </div>
      </div>
    </>
  );
}
