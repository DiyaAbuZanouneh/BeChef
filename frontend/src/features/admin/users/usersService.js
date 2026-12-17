
import axiosClient from '../../../api/axiosClient';

const usersService = {
  // Get all users
  getUsers: async (params = {}) => {
    const response = await axiosClient.get('/admin/users', { params });
    return response.data;
  },

  // Get one user
  getUser: async (userId) => {
    const response = await axiosClient.get(`/admin/users/${userId}`);
    return response.data;
  },

  // Update user role
  updateUserRole: async (userId, role) => {
    const response = await axiosClient.patch(
      `/admin/users/${userId}/role`,
      { role }
    );
    return response.data;
  },

  // Delete user
  deleteUser: async (userId) => {
    const response = await axiosClient.delete(`/admin/users/${userId}`);
    return response.data;
  },
};

export default usersService;
