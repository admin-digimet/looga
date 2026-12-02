import { SharedUiProbe, sharedUiProbeClassName } from "@looga/event-ui";

export const metadata = {
  title: "Looga — V01 visual probe",
  robots: { index: false, follow: false },
};

export default function VisualProbePage() {
  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="mb-4 text-xl font-bold">Test technique V01</h1>
      <div className={sharedUiProbeClassName}>
        <SharedUiProbe />
      </div>
      <p className="mt-4 text-sm">Aperçu technique uniquement — aucune action réelle.</p>
    </main>
  );
}
