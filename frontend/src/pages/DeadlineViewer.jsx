
import { useState } from "react";
import { CalendarDays, RefreshCw } from "lucide-react";
import { useApp } from "../context/useApp";
import DeadlineList from "../components/DeadlineList";
import { Badge, Card, PageHeading } from "../components/UI";

export default function DeadlineViewer() {
  const {
    deadlines,
    modules,
    isLoading,
    apiError,
    reloadData,
  } = useApp();

  const [moduleId, setModuleId] = useState("All");

  // Filter deadlines by selected module
  const filtered = deadlines.filter(
    (item) =>
      moduleId === "All" || item.moduleId === moduleId
  );

  // Refresh deadlines from the backend
  const handleRefresh = async () => {
    await reloadData();
  };

  return (
    <>
      <PageHeading
        icon={CalendarDays}
        title="Assignment Deadlines"
        description="Browse assignment deadlines across your modules."
      >
        <Badge tone="caution" dot>
          Local API Data · Not connected to live Moodle
        </Badge>
      </PageHeading>

      {/* Module filter */}
      <div className="filters-bar">
        <label className="inline-field">
          <span>Module</span>

          <select
            value={moduleId}
            onChange={(event) =>
              setModuleId(event.target.value)
            }
            disabled={isLoading}
          >
            <option value="All">All modules</option>

            {modules.map((module) => (
              <option
                key={module.id}
                value={module.id}
              >
                {module.id} – {module.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="button secondary"
          onClick={handleRefresh}
          disabled={isLoading}
        >
          <RefreshCw size={16} />
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <Card title="Assignment deadlines">
        {/* Loading state */}
        {isLoading && (
          <p className="helper" role="status">
            Loading deadlines from the backend...
          </p>
        )}

        {/* API error state */}
        {apiError && !isLoading && (
          <div role="alert">
            <p className="form-error">
              {apiError}
            </p>
            <button
              type="button"
              className="button secondary"
              onClick={handleRefresh}
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        )}

        {/* Deadline list */}
        {!isLoading && !apiError && (
          <>
            <p className="helper" role="status">
              {filtered.length} of {deadlines.length}{" "}
              sample deadlines ·{" "}
              {moduleId === "All"
                ? "All modules"
                : moduleId}
            </p>

            <DeadlineList
              deadlines={filtered}
              emptyTitle={
                moduleId === "All"
                  ? "No deadlines available"
                  : "No deadlines for this module"
              }
              emptyDescription={
                deadlines.length === 0
                  ? "There are no assignment deadlines in the local backend."
                  : "Choose All modules or another module to see its deadlines."
              }
            />
          </>
        )}
      </Card>
    </>
  );
}
