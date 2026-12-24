import React from "react";
import AppRouter from "./providers/AppRouter.jsx";
import { AuthProvider } from "./providers/Authprovired.jsx";
import { startWidgetSync } from "./components/widgets/sync/sync.js";

startWidgetSync();

function App(){
  return (
      <AuthProvider>
        <AppRouter/>
      </AuthProvider>
  )
}
export default App