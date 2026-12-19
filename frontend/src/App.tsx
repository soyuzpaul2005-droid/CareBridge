import { useState } from 'react';
import { Header } from '@/components/home/header';
import { Hero } from '@/components/home/hero';
import { Specialties } from '@/components/home/specialties';
import { OurHospital } from '@/components/home/our-hospital';
import { Doctors } from '@/components/home/doctors';
import { Appointment } from '@/components/home/appointment';
import { PatientInformation } from '@/components/home/patient-information';
import { Footer } from '@/components/home/footer';

export function App() {
  const [selectedSpecialty, setSelectedSpecialty] = useState('');

  return (
    <div className="page-shell">
      <Header />
      <main className="main-content">
        <Hero />
        <Specialties />
        <OurHospital />
        <Doctors onSelectSpecialty={setSelectedSpecialty} />
        <Appointment selectedSpecialty={selectedSpecialty} />
        <PatientInformation />
      </main>
      <Footer />
    </div>
  );
}

export default App;
