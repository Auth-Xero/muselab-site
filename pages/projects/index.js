import React, { useState } from "react";
import { useRouter } from "next/router";
import { FiFolderPlus, FiMusic } from "react-icons/fi";
import Layout from "../../components/layout";
import ProjectCard from "../../components/project";
import Button from "../../components/button";
import Modal from "../../components/modal";
import { SelectField, TextField } from "../../components/forms";
import { EmptyState, ErrorState, Notice, PageHeader } from "../../components/ui";
import { PageSpinner } from "../../components/spinner";
import useRequireLogin from "../../hooks/useRequireLogin";
import useApi from "../../hooks/useApi";
import { apiRequest } from "../../utils/api";
import { PROJECT_NAME_MAX, validateProjectName } from "../../utils/verify";

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "name", label: "Name" },
  { value: "version", label: "Version (MuseScore 3 first)" },
  { value: "version_desc", label: "Version (MuseScore 4 first)" },
];

function CreateProjectDialog({ open, onClose }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [genre, setGenre] = useState("");
  const [ensemble, setEnsemble] = useState("");
  const [version, setVersion] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    const invalid = validateProjectName(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await apiRequest("/projects/create", {
        method: "POST",
        body: {
          name: name.trim(),
          genre: genre.trim() || "Any",
          ensemble: ensemble.trim() || "Any",
          version,
        },
      });
      router.push(`/projects/${data.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title="Create a new project">
      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        <TextField
          label="Title"
          data-autofocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={PROJECT_NAME_MAX}
          hint={`Up to ${PROJECT_NAME_MAX} characters.`}
          required
        />
        <TextField
          label="Genre"
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          placeholder="Any"
          maxLength={64}
        />
        <TextField
          label="Ensemble"
          value={ensemble}
          onChange={(e) => setEnsemble(e.target.value)}
          placeholder="Any"
          maxLength={64}
        />
        <SelectField
          label="MuseScore version"
          value={version}
          onChange={(e) => setVersion(Number(e.target.value))}
          hint="The plugin for this MuseScore version opens the project. This cannot be changed later."
          options={[
            { value: 3, label: "MuseScore 3 (.mscx)" },
            { value: 4, label: "MuseScore 4 (.mscz)" },
          ]}
        />
        {error && (
          <Notice tone="error" role="alert">
            <p>{error}</p>
          </Notice>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 mt-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Create project
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Projects() {
  const session = useRequireLogin();
  const [sort, setSort] = useState("newest");
  const [creating, setCreating] = useState(false);
  const { data, error, loading, reload } = useApi(session ? `/projects/list?sort=${sort}` : null);
  const projects = Array.isArray(data) ? data : [];

  return (
    <Layout title="Your projects">
      <PageHeader
        eyebrow={session ? `Welcome to MuseLab, ${session.username}!` : "Welcome to MuseLab!"}
        title={
          <>
            Your <b className="text-teal-400">projects</b>
          </>
        }
        actions={
          <Button onClick={() => setCreating(true)} disabled={!session}>
            <FiFolderPlus aria-hidden="true" /> New project
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="text-white/60 text-sm" aria-live="polite">
          {data ? `${projects.length} project${projects.length === 1 ? "" : "s"}` : ""}
        </p>
        <div className="flex items-center gap-2">
          <label htmlFor="project-sort" className="text-sm text-white/60">
            Sort by
          </label>
          <select
            id="project-sort"
            className="h-9 pl-2 pr-7 rounded-md text-sm bg-slate-800/70 ring-1 ring-slate-600 text-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-400"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} title="Could not load your projects." />
      ) : !data && (loading || !session) ? (
        <PageSpinner label="Loading projects…" />
      ) : projects.length === 0 ? (
        <EmptyState icon={FiMusic} title="You don't have any projects yet.">
          <p>Create one here or in the MuseLab plugin, or ask someone to add you to theirs.</p>
        </EmptyState>
      ) : (
        <ul
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 ${loading ? "opacity-60" : ""}`}
          aria-busy={loading || undefined}
        >
          {projects.map((project) => (
            <li key={project.projectId}>
              <ProjectCard project={project} session={session} />
            </li>
          ))}
        </ul>
      )}

      {creating && <CreateProjectDialog open={creating} onClose={() => setCreating(false)} />}
    </Layout>
  );
}
