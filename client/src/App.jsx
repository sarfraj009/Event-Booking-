import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/Navbar';

const Home = lazy(() => import('./pages/Home'));
const EventDetail = lazy(() => import('./pages/EventDetail'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const UserDashboard = lazy(() => import('./pages/UserDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const CheckIn = lazy(() => import('./pages/CheckIn'));
const Cart = lazy(() => import('./pages/Cart'));
const VerifyCertificate = lazy(() => import('./pages/VerifyCertificate'));
const PaymentSuccess = lazy(() => import('./pages/PaymentSuccess'));
const PaymentFailed = lazy(() => import('./pages/PaymentFailed'));
const MyTickets = lazy(() => import('./pages/MyTickets'));
const Profile = lazy(() => import('./pages/Profile'));

function App() {
    return (
        <Router>
            <div className="min-h-screen flex flex-col">
                <Toaster
                    position="top-right"
                    toastOptions={{
                        duration: 3200,
                        style: {
                            background: '#0f172a',
                            color: '#f8fafc',
                            borderRadius: '14px',
                            padding: '12px 16px',
                            fontSize: '14px',
                            fontWeight: 500,
                            border: '1px solid rgba(255,255,255,0.08)',
                            boxShadow: '0 20px 40px -12px rgba(0,0,0,0.35)',
                        },
                        success: {
                            iconTheme: { primary: '#d4af37', secondary: '#0f172a' },
                        },
                        error: {
                            iconTheme: { primary: '#ef4444', secondary: '#fff' },
                        },
                    }}
                />
                <Navbar />
                <main className="flex-grow container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <Suspense
                        fallback={
                            <div className="max-w-6xl mx-auto py-12 space-y-6">
                                <div className="h-56 rounded-3xl skeleton" />
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="h-64 rounded-2xl skeleton" />
                                    <div className="h-64 rounded-2xl skeleton" />
                                    <div className="h-64 rounded-2xl skeleton" />
                                </div>
                            </div>
                        }
                    >
                        <Routes>
                            <Route path="/" element={<Home />} />
                            <Route path="/events/:id" element={<EventDetail />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />
                            <Route path="/dashboard" element={<UserDashboard />} />
                            <Route path="/my-tickets" element={<MyTickets />} />
                            <Route path="/profile" element={<Profile />} />
                            <Route path="/admin" element={<AdminDashboard />} />
                            <Route path="/check-in" element={<CheckIn />} />
                            <Route path="/cart" element={<Cart />} />
                            <Route path="/verify/:certId" element={<VerifyCertificate />} />
                            <Route path="/payment-success" element={<PaymentSuccess />} />
                            <Route path="/payment-failed" element={<PaymentFailed />} />
                            <Route
                                path="*"
                                element={
                                    <div className="text-center py-24">
                                        <p className="text-sm font-bold tracking-widest uppercase text-amber-600 mb-2">Error 404</p>
                                        <h1 className="text-4xl font-extrabold text-gray-900 mb-4">Page Not Found</h1>
                                        <p className="text-gray-500 mb-8">The page you are looking for doesn't exist or was moved.</p>
                                        <a href="/" className="inline-block bg-gray-900 text-white font-bold px-6 py-3 rounded-xl hover:bg-black transition">
                                            Back to Events
                                        </a>
                                    </div>
                                }
                            />
                        </Routes>
                    </Suspense>
                </main>
            </div>
        </Router>
    );
}

export default App;
