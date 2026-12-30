import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { fetchPortalChildren } from '../services/api';

const PortalStudentContext = createContext(null);

export function PortalStudentProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [loadingChildren, setLoadingChildren] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !user || !['STUDENT', 'PARENT'].includes(user.Role)) {
      setStudents([]);
      setSelectedStudentId('');
      return;
    }

    let active = true;
    setLoadingChildren(true);
    setSelectedStudentId(''); // reset on user switch to avoid stale 403

    fetchPortalChildren()
      .then((res) => {
        if (!active) return;
        const list = res.data.items || [];
        setStudents(list);
        if (list.length > 0) {
          setSelectedStudentId(String(list[0].StudentID));
        }
      })
      .catch(() => {
        if (active) setStudents([]);
      })
      .finally(() => {
        if (active) setLoadingChildren(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.UserID, user?.Role]);

  const selectedStudent =
    students.find((s) => String(s.StudentID) === String(selectedStudentId)) || students[0] || null;

  return (
    <PortalStudentContext.Provider
      value={{
        students,
        selectedStudentId: selectedStudent ? String(selectedStudent.StudentID) : '',
        selectedStudent,
        setSelectedStudentId,
        loadingChildren,
        isParent: user?.Role === 'PARENT',
      }}
    >
      {children}
    </PortalStudentContext.Provider>
  );
}

export function usePortalStudent() {
  const ctx = useContext(PortalStudentContext);
  if (!ctx) {
    throw new Error('usePortalStudent must be used inside PortalStudentProvider');
  }
  return ctx;
}
