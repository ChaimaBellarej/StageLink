import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

export interface Experience {
  id?: number;
  titre: string;
  entreprise: string;
  lieu?: string;
  date_debut: string;
  date_fin?: string;
  actuel: boolean;
  description?: string;
}

export interface Formation {
  id?: number;
  diplome: string;
  etablissement: string;
  lieu?: string;
  date_debut: string;
  date_fin?: string;
  actuel: boolean;
  description?: string;
}

export interface Certification {
  id?: number;
  nom: string;
  organisation: string;
  date_obtention: string;
  date_expiration?: string;
  url?: string;
  identifiant?: string;
}

export interface Langue {
  id?: number;
  langue: string;
  niveau: string;
}

export interface Project {
  id?: number;
  titre: string;
  description?: string;
  lien?: string;
  technologies?: string[];
}

@Injectable({
  providedIn: 'root'
})
export class ProfileService {
  private http = inject(HttpClient);
  private apiUrl = '/api/etudiant/profile';

  // Experiences
  getExperiences(): Observable<Experience[]> {
    return this.http.get<Experience[]>(`${this.apiUrl}/experiences`).pipe(timeout(10000));
  }
  addExperience(data: Experience): Observable<Experience> {
    return this.http.post<Experience>(`${this.apiUrl}/experiences`, data).pipe(timeout(10000));
  }
  updateExperience(id: number, data: Experience): Observable<Experience> {
    return this.http.put<Experience>(`${this.apiUrl}/experiences/${id}`, data).pipe(timeout(10000));
  }
  deleteExperience(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/experiences/${id}`).pipe(timeout(10000));
  }

  // Formations
  getFormations(): Observable<Formation[]> {
    return this.http.get<Formation[]>(`${this.apiUrl}/formations`).pipe(timeout(10000));
  }
  addFormation(data: Formation): Observable<Formation> {
    return this.http.post<Formation>(`${this.apiUrl}/formations`, data).pipe(timeout(10000));
  }
  updateFormation(id: number, data: Formation): Observable<Formation> {
    return this.http.put<Formation>(`${this.apiUrl}/formations/${id}`, data).pipe(timeout(10000));
  }
  deleteFormation(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/formations/${id}`).pipe(timeout(10000));
  }

  // Certifications
  getCertifications(): Observable<Certification[]> {
    return this.http.get<Certification[]>(`${this.apiUrl}/certifications`).pipe(timeout(10000));
  }
  addCertification(data: Certification): Observable<Certification> {
    return this.http.post<Certification>(`${this.apiUrl}/certifications`, data).pipe(timeout(10000));
  }
  updateCertification(id: number, data: Certification): Observable<Certification> {
    return this.http.put<Certification>(`${this.apiUrl}/certifications/${id}`, data).pipe(timeout(10000));
  }
  deleteCertification(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/certifications/${id}`).pipe(timeout(10000));
  }

  // Langues
  getLangues(): Observable<Langue[]> {
    return this.http.get<Langue[]>(`${this.apiUrl}/langues`).pipe(timeout(10000));
  }
  addLangue(data: Langue): Observable<Langue> {
    return this.http.post<Langue>(`${this.apiUrl}/langues`, data).pipe(timeout(10000));
  }
  updateLangue(id: number, data: Langue): Observable<Langue> {
    return this.http.put<Langue>(`${this.apiUrl}/langues/${id}`, data).pipe(timeout(10000));
  }
  deleteLangue(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/langues/${id}`).pipe(timeout(10000));
  }

  // Projects
  getProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(`${this.apiUrl}/projects`).pipe(timeout(10000));
  }
  addProject(data: Project): Observable<Project> {
    return this.http.post<Project>(`${this.apiUrl}/projects`, data).pipe(timeout(10000));
  }
  updateProject(id: number, data: Project): Observable<Project> {
    return this.http.put<Project>(`${this.apiUrl}/projects/${id}`, data).pipe(timeout(10000));
  }
  deleteProject(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/projects/${id}`).pipe(timeout(10000));
  }
}
