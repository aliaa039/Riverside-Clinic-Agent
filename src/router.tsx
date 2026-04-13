
import { createBrowserRouter } from "react-router-dom";
import ChatPage from "./routes/index";

const router = createBrowserRouter([
  {
    path: "/",
    element: <ChatPage />,
  },
]);

export default router;

  