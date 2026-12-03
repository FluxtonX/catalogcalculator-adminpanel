/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react'

// Simple front-end login: the right email + password opens the dashboard.
export const ADMIN_LOGIN = { email: 'admin@cc.com', password: 'asdf1234' }

const AuthContext = createContext(null)
const FLAG = 'cc-admin-signed-in'

export function AuthProvider({ children }) {
  const [signedIn, setSignedIn] = useState(() => localStorage.getItem(FLAG) === '1')

  const signIn = async ({ email, password }) => {
    if (email.trim().toLowerCase() !== ADMIN_LOGIN.email || password !== ADMIN_LOGIN.password) {
      throw new Error('Wrong email or password.')
    }
    localStorage.setItem(FLAG, '1')
    setSignedIn(true)
  }

  const signOut = () => {
    localStorage.removeItem(FLAG)
    setSignedIn(false)
  }

  const user = signedIn ? { email: ADMIN_LOGIN.email } : null
  return <AuthContext.Provider value={{ session: user, user, signIn, signOut }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
