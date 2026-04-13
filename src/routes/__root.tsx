import { createRootRoute, Outlet } from '@tanstack/react-router'

export const Route = createRootRoute({
    component: () => (
        <div id="root-layout">
            {/* Outlet is where index.tsx will be rendered */}
            <Outlet />
        </div>
    ),
})