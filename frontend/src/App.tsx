import { Navigate, Route, Routes } from "react-router"
import { Chat } from "@/pages/Chat"
import { Dashboard } from "@/pages/Dashboard"
import { Indicadores } from "@/pages/Indicadores"
import { Login } from "@/pages/Login"

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Chat />} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/indicadores" element={<Indicadores />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
