import { Settings } from "@/components/settings";

export const metadata = { title: "Settings · Actionbox" };

export default function SettingsPage() {
  return (
    <>
      <h1 className="ab-heading">Settings</h1>
      <Settings />
    </>
  );
}
