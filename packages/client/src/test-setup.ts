// A DOM for @testing-library/react's renderHook. The hooks under test use
// none of it themselves: they run the same in React Native.
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
