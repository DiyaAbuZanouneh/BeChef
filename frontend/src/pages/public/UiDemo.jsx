import { useState } from "react";
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  FormInput,
  ImageUpload,
  Loader,
  Modal,
  notify,
} from "../../components/ui";

// Demo page: every shared component in use. Copy from here when building real pages.
const ALL_USERS = Array.from({ length: 23 }, (_, i) => ({
  id: i + 1,
  name: `Demo user ${i + 1}`,
  email: `user${i + 1}@example.com`,
  role: ["student", "chef", "admin"][i % 3],
}));
const PAGE_SIZE = 5;

const COLUMNS = [
  { key: "avatar", header: "", render: (row) => <Avatar user={row} /> },
  { key: "name", header: "Name" },
  { key: "email", header: "Email" },
  { key: "role", header: "Role" },
];

function Section({ title, children }) {
  return (
    <section className="stack">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export default function UiDemo() {
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [file, setFile] = useState(null);
  const [name, setName] = useState("");
  const [showError, setShowError] = useState(true);

  const rows = ALL_USERS.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const confirmDelete = () => {
    setConfirmLoading(true);
    setTimeout(() => {
      setConfirmLoading(false);
      setConfirmOpen(false);
      notify.success("Deleted (demo).");
    }, 800);
  };

  return (
    <div className="page stack" style={{ gap: "var(--space-6)" }}>
      <div>
        <h1>UI kit demo</h1>
        <p className="text-muted">
          Every shared component. Import them from <code>components/ui</code>.
        </p>
      </div>

      <Section title="Button">
        <div className="row">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="ghost">Ghost</Button>
          <Button size="sm">Small</Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="FormInput">
        <div className="stack" style={{ maxWidth: "26rem" }}>
          <FormInput
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            hint="Your public name"
          />
          <FormInput
            label="Email (with error)"
            type="email"
            error={showError ? "The email field is required." : undefined}
            onChange={() => setShowError(false)}
          />
          <FormInput as="textarea" label="Bio" />
          <FormInput as="select" label="Category">
            <option>Desserts</option>
            <option>Pastries</option>
          </FormInput>
        </div>
      </Section>

      <Section title="ImageUpload">
        <div style={{ maxWidth: "26rem" }}>
          <ImageUpload label="Course image" onChange={setFile} />
          <p className="text-muted">
            Selected file: {file ? file.name : "none"}
          </p>
        </div>
      </Section>

      <Section title="Card">
        <div className="demo-grid">
          <Card title="Simple card">
            <p className="text-muted">Some content.</p>
          </Card>
          <Card
            title="Card with footer"
            footer={<Button size="sm">Open</Button>}
          >
            <p className="text-muted">Cards can have an image and a footer.</p>
          </Card>
        </div>
      </Section>

      <Section title="Loader">
        <Loader label="Loading courses..." />
      </Section>

      <Section title="Toast">
        <div className="row">
          <Button
            variant="secondary"
            onClick={() => notify.success("Saved successfully.")}
          >
            Success
          </Button>
          <Button
            variant="secondary"
            onClick={() => notify.error("Something went wrong.")}
          >
            Error
          </Button>
          <Button
            variant="secondary"
            onClick={() => notify.info("Just so you know.")}
          >
            Info
          </Button>
        </div>
      </Section>

      <Section title="Modal and ConfirmDialog">
        <div className="row">
          <Button onClick={() => setModalOpen(true)}>Open modal</Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Delete something
          </Button>
        </div>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Add category"
          footer={
            <>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setModalOpen(false);
                  notify.success("Category added (demo).");
                }}
              >
                Save
              </Button>
            </>
          }
        >
          <FormInput label="Category name" />
        </Modal>
        <ConfirmDialog
          open={confirmOpen}
          title="Delete user?"
          message="This removes the user and all of their data. This cannot be undone."
          confirmLabel="Delete"
          loading={confirmLoading}
          onConfirm={confirmDelete}
          onCancel={() => setConfirmOpen(false)}
        />
      </Section>

      <Section title="DataTable (pagination, loading and empty states)">
        <DataTable
          columns={COLUMNS}
          data={rows}
          pagination={{
            page,
            lastPage: Math.ceil(ALL_USERS.length / PAGE_SIZE),
            onPageChange: setPage,
          }}
        />
        <DataTable columns={COLUMNS} data={[]} emptyMessage="No users found." />
        <DataTable columns={COLUMNS} data={[]} loading />
      </Section>
    </div>
  );
}
