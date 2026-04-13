import { RouterProvider, createRouter, createRoute } from '@tanstack/react-router'
import { Route as rootRoute } from './routes/__root'
import ChatPage from './routes/index'

// 1. Create the index route mapping it to your ChatPage component
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: ChatPage,
})

// 2. Build the route tree
const routeTree = rootRoute.addChildren([indexRoute])

// 3. Create the router instance
const router = createRouter({ routeTree })

// 4. Provide the router to the App
export default function App() {
  return <RouterProvider router={router} />
}