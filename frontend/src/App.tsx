import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

function App(): JSX.Element {
  return (
    <Router>
      <div className="App">
        <header>
          <h1>SMS Journaling Bot Admin</h1>
        </header>
        <main>
          <Routes>
            <Route
              path="/"
              element={<div>Welcome to SMS Journaling Bot</div>}
            />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
