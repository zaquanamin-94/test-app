# This is the taxonomies_route module for the package# This is the taxonomies_route module for the package
from typing import List, Optional, Dict
from fastapi import APIRouter, Depends, Body, File, UploadFile, HTTPException
from fastapi.responses import RedirectResponse, StreamingResponse
from sqlmodel import Session
from src.utils.db import get_session
from src.taxonomy.taxonomy_service import TaxonomyService
from src.taxonomy.taxonomy_schema import TaxonomyCombination, Taxonomy, TaxonomyCreate, TaxonomyUpdate, TaxonomyCategory, TaxonomyCategoryCreate, TaxonomyCategoryUpdate
from uuid import UUID
import io

v1_router = APIRouter(prefix="/taxonomies", tags=["Taxonomies"])
public_v1_router = APIRouter(prefix="/taxonomies", tags=["Taxonomies"])


### Taxonomies ###

@v1_router.get("", response_model=List[Taxonomy])
def get_taxonomies(
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    return service.get_taxonomies()


### Taxonomy Combinations ###

@v1_router.get("/combinations", response_model=List[TaxonomyCombination])
def get_combinations(
    type: Optional[str] = None,
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    return service.get_combinations(type)

@v1_router.post("/combinations/generate", response_model=TaxonomyCombination)
def generate_combinations(
    taxonomy_ids: List[str] = Body(..., embed=True, description="List of taxonomy UUIDs to combine"),
    excluded_categories: Optional[Dict[str, List[str]]] = Body(None, embed=True, description="Dictionary mapping taxonomy IDs to lists of excluded category IDs"),
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    return service.generate_combinations(taxonomy_ids, excluded_categories)

@v1_router.post("/combinations/upload", response_model=TaxonomyCombination)
def upload_combinations(
    file: UploadFile = File(...),
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    return service.upload_combinations(file)

@v1_router.delete("/combinations")
def delete_combination(
    filename: str = Body(..., embed=True, description="The filename of the combination to delete"),
    type: str = Body(..., embed=True, description="The type of combination to delete"),
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    service.delete_combination(filename, type)
    return {"message": "Combination file deleted successfully"}

@public_v1_router.get("/combinations/download/{type}/{filename:path}", description="Download a combination file through proxy")
def proxy_download_combination(
    type: str,
    filename: str,
    session: Session = Depends(get_session)
):
    """Proxy download endpoint that streams the file from MinIO"""
    try:
        service = TaxonomyService(session)
        file_path = f"combinations/{type}/{filename}"
        
        # Get the file data from MinIO
        data = service.get_file_data(file_path)
        
        # Determine content type based on file extension
        content_type = "text/csv" if filename.lower().endswith('.csv') else "application/octet-stream"

        # Create a streaming response
        return StreamingResponse(
            io.BytesIO(data),
            media_type=content_type,
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"'
            }
        )
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"File not found: {str(e)}")


### Individual Taxonomy Routes ###

@v1_router.get("/{id}", response_model=Taxonomy)
def get_taxonomy_by_id(
    id: UUID,
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    taxonomy = service.get_taxonomy(id)
    if not taxonomy:
        raise HTTPException(status_code=404, detail="Taxonomy not found")
    return taxonomy

@v1_router.post("", response_model=Taxonomy)
def create_taxonomy(
    taxonomy: TaxonomyCreate = Body(...),
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    return service.create_taxonomy(taxonomy)

@v1_router.put("/{id}", response_model=Taxonomy)
def update_taxonomy(
    id: UUID,
    taxonomy: TaxonomyUpdate = Body(...),
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    return service.update_taxonomy(id, taxonomy)

@v1_router.delete("/{id}")
def delete_taxonomy(
    id: UUID,
    session: Session = Depends(get_session)
):
    service = TaxonomyService(session)
    return service.delete_taxonomy(id)


### Taxonomy Categories ###

@v1_router.get("/{taxonomy_id}/categories", response_model=List[TaxonomyCategory])
def get_categories_by_taxonomy_id(
    taxonomy_id: UUID,
    session: Session = Depends(get_session)
):
    """Get all categories for a specific taxonomy"""
    service = TaxonomyService(session)
    return service.get_categories(taxonomy_id)

@v1_router.post("/{taxonomy_id}/categories", response_model=TaxonomyCategory)
def create_category_by_taxonomy_id(
    taxonomy_id: UUID,
    category: TaxonomyCategoryCreate = Body(...),
    session: Session = Depends(get_session)
):
    """Create a new category for a specific taxonomy"""
    service = TaxonomyService(session)
    return service.create_category(taxonomy_id, category)

@v1_router.delete("/categories/bulk")
def bulk_delete_categories(
    category_ids: List[UUID] = Body(...),
    session: Session = Depends(get_session)
):
    """Delete multiple categories in bulk"""
    service = TaxonomyService(session)
    return service.bulk_delete_categories(category_ids)

@v1_router.get("/categories/{id}", response_model=TaxonomyCategory)
def get_category_by_id(
    id: UUID,
    session: Session = Depends(get_session)
):
    """Get a specific category by its ID"""
    service = TaxonomyService(session)
    category = service.get_category(id)
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    return category

@v1_router.put("/categories/{id}", response_model=TaxonomyCategory)
def update_category(
    id: UUID,
    category: TaxonomyCategoryUpdate = Body(...),
    session: Session = Depends(get_session)
):
    """Update a specific category"""
    service = TaxonomyService(session)
    return service.update_category(id, category)

@v1_router.delete("/categories/{id}")
def delete_category(
    id: UUID,
    session: Session = Depends(get_session)
):
    """Delete a specific category"""
    service = TaxonomyService(session)
    return service.delete_category(id)

@v1_router.post("/{taxonomy_id}/categories/upload")
async def upload_categories_by_taxonomy_id(
    taxonomy_id: UUID,
    file: UploadFile = File(...),
    session: Session = Depends(get_session)
):
    """Upload a category file for a specific taxonomy"""
    service = TaxonomyService(session)
    return await service.upload_categories(taxonomy_id, file)
