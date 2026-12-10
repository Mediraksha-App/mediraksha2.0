import { Toaster } from "react-hot-toast"
import { Navigate, Route, Routes } from "react-router"
import { useEffect, useState } from "react"

import DoctorPage from "./doc/DoctorPage"
import DoctorProfile from "./doc/DoctorProfile"

import Services from "./components/Services"
import UserProfile from './user/UserProfile'

import Splash from './components/Splash'

import Auth from "./pages/Auth"
import DoctorAuth from "./pages/DoctorAuth"
import GoogleSuccess from "./pages/GoogleSuccess"

import UserPage from "./user/UserPage"
import Upload from "./service/Upload"
import Records from "./service/Records"
import RecordDetail from "./service/RecordDetail"
import CollectionDetail from "./service/CollectionDetail"
import Map from "./service/Map"
import Hospital from "./service/Hospital"
// import Health from "./service/Health" removing
import HealthHub from "./service/healthhub/HealthHub"
import HealthHubList from "./service/healthhub/HealthHubList"
import HealthHubCondition from "./service/healthhub/HealthHubCondition"
import HealthHubSaved from "./service/healthhub/HealthHubSaved"
import HealthHubAsk from "./service/healthhub/HealthHubAsk"
import AdminQueue from "./service/healthhub/admin/AdminQueue"
import AdminPipelineDrafts from "./service/healthhub/admin/AdminPipelineDrafts"
import AdminPipelineDraftPreview from "./service/healthhub/admin/AdminPipelineDraftPreview"
import AdminArticles from "./service/healthhub/admin/AdminArticles"
import AdminEditor from "./service/healthhub/admin/AdminEditor"
import AdminSources from "./service/healthhub/admin/AdminSources"
import AdminUpdates from "./service/healthhub/admin/AdminUpdates"
import AdminDiscovery from "./service/healthhub/admin/AdminDiscovery"
import Appointment from "./service/Appointment"
import AddDoctor from "./service/AddDoctor"

function App() {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  if (isLoading) {
    return <Splash />;
  }
  return (
    <>
      <div><Toaster /></div>
      <div>
        <Routes>
          {/* Doctor Routes */}
          <Route path="/doctor" element={<DoctorPage />} />
          <Route path="/doctorprofile" element={<DoctorProfile />} />

          {/* Auth Routes */}
          <Route path="/auth" element={<Auth />} />
          <Route path="/doctor-auth" element={<DoctorAuth />} />
          <Route path="/auth/google/success" element={<GoogleSuccess />} />

          {/* User Routes */}
          <Route path="/" element={<UserPage />} />
          <Route path="/userprofile" element={<UserProfile />} />

          <Route path="/services" element={<Services />} />
          {/* Login not require */}
          <Route path="/map" element={<Map />} />
          <Route path="/hospital" element={<Hospital />} />
          {/* HealthHub (public discovery; saving/history need login inside the pages) */}
          <Route path="/healthhub" element={<HealthHub />} />
          <Route path="/healthhub/conditions" element={<HealthHubList />} />
          <Route path="/healthhub/category/:slug" element={<HealthHubList />} />
          <Route path="/healthhub/condition/:slug" element={<HealthHubCondition />} />
          <Route path="/healthhub/saved" element={<HealthHubSaved />} />
          <Route path="/healthhub/ask" element={<HealthHubAsk />} />
          <Route path="/healthhub/admin" element={<AdminQueue />} />
          <Route path="/healthhub/admin/pipeline-drafts" element={<AdminPipelineDrafts />} />
          <Route path="/healthhub/admin/pipeline-drafts/:slug" element={<AdminPipelineDraftPreview />} />
          <Route path="/healthhub/admin/articles" element={<AdminArticles />} />
          <Route path="/healthhub/admin/articles/:id" element={<AdminEditor />} />
          <Route path="/healthhub/admin/sources" element={<AdminSources />} />
          <Route path="/healthhub/admin/updates" element={<AdminUpdates />} />
          <Route path="/healthhub/admin/discovery" element={<AdminDiscovery />} />
          {/* Legacy "Disease solution" URL */}
          <Route path="/disease" element={<Navigate to="/healthhub" replace />} />

          {/* Login require */}
          <Route path="/upload" element={<Upload />} />
          <Route path="/records" element={<Records />} />
          <Route path="/records/:id" element={<RecordDetail />} />
          <Route path="/collections/:id" element={<CollectionDetail />} />
          <Route path="/appointment" element={<Appointment />} />
          <Route path="/doctoravailability" element={<Navigate to="/appointment" replace />} />
          <Route path="/adddoctor" element={<AddDoctor />} />


        </Routes>
      </div>

    </>
  )
}

export default App
