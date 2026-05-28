export interface PublicUserDto {
  id: string
  email: string
  createdAt: string
  updatedAt: string
}

export interface AuthResponseDto {
  user: PublicUserDto
  token: string
}
