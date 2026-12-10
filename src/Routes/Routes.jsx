import { Navigate, useRoutes } from "react-router-dom";

import Landing from "../pages/Landing";
import Blogs from "../pages/Blogs";
import Blog_inner_sec from "../components/Blog_inner_sec";
import LivingBiography from "../pages/LivingBiography";
import PersonalEffects from "../pages/personalEffects/PersonalEffects";
import ParticlePortrait from "../pages/particlePortrait/ParticlePortrait";

const Routes = () => {
  return useRoutes([
    { path: "/", element: <Landing /> },
    { path: "/blogs", element: <Blogs /> },
    { path: "/blog-inner/:id", element: <Blog_inner_sec /> },
    { path: "/new", element: <LivingBiography /> },
    { path: "/new1", element: <PersonalEffects /> },
    { path: "/new2", element: <ParticlePortrait /> },
    { path: "/living-biography", element: <Navigate to="/new" replace /> },
    { path: "*", element: <Navigate to="/" replace /> },
  ]);
};

export default Routes;
