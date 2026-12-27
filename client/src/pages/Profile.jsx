import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../utils/axios';
import { AuthContext } from '../context/AuthContext';

const Profile = () => {
    const { user, updateUser } = useContext(AuthContext);
    const navigate = useNavigate();
    const [profile, setProfile] = useState({ name: '', phone: '', city: '', bio: '', profileImage: '' });
    const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!user) {
            navigate('/login');
            return;
        }
        api.get('/users/profile')
            .then(({ data }) => setProfile({
                name: data.name || '',
                phone: data.phone || '',
                city: data.city || '',
                bio: data.bio || '',
                profileImage: data.profileImage || ''
            }))
            .catch(() => toast.error('Unable to load profile.'));
    }, [user, navigate]);

    const saveProfile = async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
            const { data } = await api.put('/users/profile', profile);
            updateUser(data);
            toast.success('Profile updated successfully!');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to update profile.');
        } finally {
            setSaving(false);
        }
    };

    const changePassword = async (event) => {
        event.preventDefault();
        try {
            await api.put('/users/password', passwords);
            setPasswords({ currentPassword: '', newPassword: '' });
            toast.success('Password changed successfully!');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Unable to change password.');
        }
    };

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            {/* Obsidian & Gold Header */}
            <div className="relative bg-obsidian text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-white/10 overflow-hidden flex items-center gap-5">
                <div className="absolute -top-20 -right-20 w-64 h-64 bg-gold-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-400 to-gold-600 text-obsidian flex items-center justify-center text-2xl font-extrabold uppercase overflow-hidden shrink-0 shadow-lg">
                    {profile.profileImage ? (
                        <img src={profile.profileImage} alt={profile.name} className="w-full h-full object-cover" />
                    ) : (
                        profile.name?.charAt(0) || user?.name?.charAt(0) || 'U'
                    )}
                </div>
                <div className="relative z-10">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-gold-300 mb-1">Account Settings</p>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Profile Settings</h1>
                    <p className="text-gray-400 text-sm mt-0.5">{user?.email}</p>
                </div>
            </div>

            <form onSubmit={saveProfile} className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-5">
                <h2 className="text-xl font-extrabold text-obsidian">Personal Details</h2>
                <div className="grid gap-5 md:grid-cols-2">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Full name
                        <input required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="mt-2 w-full rounded-xl border border-gray-200 bg-surface focus:bg-white px-4 py-3 text-sm font-normal text-gray-900 outline-none focus:ring-2 focus:ring-gold-500" />
                    </label>
                    <label className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Phone
                        <input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="mt-2 w-full rounded-xl border border-gray-200 bg-surface focus:bg-white px-4 py-3 text-sm font-normal text-gray-900 outline-none focus:ring-2 focus:ring-gold-500" />
                    </label>
                    <label className="text-xs font-extrabold uppercase tracking-wider text-gray-500">City
                        <input value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} className="mt-2 w-full rounded-xl border border-gray-200 bg-surface focus:bg-white px-4 py-3 text-sm font-normal text-gray-900 outline-none focus:ring-2 focus:ring-gold-500" />
                    </label>
                    <label className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Profile image URL
                        <input type="url" value={profile.profileImage} onChange={(e) => setProfile({ ...profile, profileImage: e.target.value })} className="mt-2 w-full rounded-xl border border-gray-200 bg-surface focus:bg-white px-4 py-3 text-sm font-normal text-gray-900 outline-none focus:ring-2 focus:ring-gold-500" />
                    </label>
                </div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500">Bio
                    <textarea rows="4" maxLength="500" value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} className="mt-2 w-full rounded-xl border border-gray-200 bg-surface focus:bg-white px-4 py-3 text-sm font-normal text-gray-900 outline-none focus:ring-2 focus:ring-gold-500" />
                </label>
                <button disabled={saving} className="rounded-xl bg-obsidian px-6 py-3 text-sm font-extrabold text-white hover:bg-black transition shadow-md disabled:opacity-60">
                    {saving ? 'Saving...' : 'Save Profile'}
                </button>
            </form>

            <form onSubmit={changePassword} className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-5">
                <h2 className="text-xl font-extrabold text-obsidian">Change Password</h2>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500">Current password
                    <input required type="password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} className="mt-2 w-full rounded-xl border border-gray-200 bg-surface focus:bg-white px-4 py-3 text-sm font-normal text-gray-900 outline-none focus:ring-2 focus:ring-gold-500" />
                </label>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500">New password
                    <input required minLength="8" type="password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} className="mt-2 w-full rounded-xl border border-gray-200 bg-surface focus:bg-white px-4 py-3 text-sm font-normal text-gray-900 outline-none focus:ring-2 focus:ring-gold-500" />
                </label>
                <button className="rounded-xl border-2 border-obsidian px-6 py-2.5 text-sm font-extrabold text-obsidian hover:bg-obsidian hover:text-gold-300 transition">
                    Change Password
                </button>
            </form>
        </div>
    );
};

export default Profile;
