import GymTracker from "./GymTracker";
import { useLang } from "./i18n/lang";

function App() {
  // Re-renders the whole tree when Settings changes the language.
  useLang();
  return (
    <main>
      <GymTracker />
    </main>
  );
}

export default App;
