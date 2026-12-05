import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ArenaMatchContainer } from "./components/game3d/ArenaMatchContainer.jsx";
import { LobbyScreen } from "./components/lobby/LobbyScreen.jsx";
import { Toaster } from "./components/ui/sonner.jsx";
import { GameProvider, useGame } from "./context/GameContext.jsx";

function GameViewportRouter() {
  const { screen } = useGame();
  return screen === "playing" ? <ArenaMatchContainer /> : <LobbyScreen />;
}

export function App() {
  return (
    <BrowserRouter>
      <GameProvider>
        <Toaster position="top-right" />
        <Routes>
          <Route path="/" element={<GameViewportRouter />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </GameProvider>
    </BrowserRouter>
  );
}

export default App;
