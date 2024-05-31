import AppShell from "./AppShell";
import { useLang } from "@/i18n/lang";

function App() {
  // Re-renders the whole tree when Settings changes the language.
  useLang();
  return (
    <main>
      <AppShell />
    </main>
  );
}

export default App;
