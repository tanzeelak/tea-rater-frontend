import React, { useEffect, useState } from "react";
import { getAdminData } from "../services/api";

const AUTH_TOKEN_KEY = "authToken";

const Dashboard: React.FC = () => {
    const [adminData, setAdminData] = useState<object[]>([]);

  useEffect(() => {
    // Step 1: Read the same key that login and registration write the token to.
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
        getAdminData(token).then((res) => setAdminData(res.data as object[]));
    }
  }, []);

  return (
    <div>
      <h1>Admin Dashboard</h1>
      <pre>{JSON.stringify(adminData, null, 2)}</pre>
    </div>
  );
};

export default Dashboard;
