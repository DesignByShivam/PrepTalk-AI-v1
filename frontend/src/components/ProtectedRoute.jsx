import React from 'react';
import { Navigate } from 'react-router-dom';
import db from '../utils/db';

const ProtectedRoute = ({ children }) => {
    const user = db.getCurrentUser();

    if (!user) {
        // Redirect to signup if not authenticated
        return <Navigate to="/signup" replace />;
    }

    return children;
};

export default ProtectedRoute;
