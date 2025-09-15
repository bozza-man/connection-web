import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button.jsx'
import { Label } from '@/components/ui/label.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table.jsx'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog.jsx'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Avatar, AvatarFallback } from '@/components/ui/avatar.jsx'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination.jsx'
import { Slider } from '@/components/ui/slider.jsx'
import { Plus, Edit, Trash2, Users, ArrowRight } from 'lucide-react'
import { toast } from 'sonner'

export function ConnectionManager({ onConnectionChange }) {
  const [connections, setConnections] = useState([])
  const [users, setUsers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingConnection, setEditingConnection] = useState(null)
  const [formData, setFormData] = useState({
    from_user_id: '',
    to_user_id: '',
    relationship_type: 'friend',
    strength: [5]
  })

  const relationshipTypes = [
    { value: 'friend', label: 'Friend' },
    { value: 'family', label: 'Family' },
    { value: 'colleague', label: 'Colleague' },
    { value: 'acquaintance', label: 'Acquaintance' },
    { value: 'mentor', label: 'Mentor' },
    { value: 'follower', label: 'Follower' },
    { value: 'business', label: 'Business' }
  ]

  useEffect(() => {
    loadConnections()
    loadUsers()
  }, [currentPage])

  const loadConnections = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: '10'
      })

      const response = await fetch(`/api/connections?${params}`)
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setConnections(result.data)
          setTotalPages(result.pagination.total_pages)
        }
      }
    } catch (error) {
      console.error('Failed to load connections:', error)
      toast.error('Failed to load connections')
    } finally {
      setIsLoading(false)
    }
  }

  const loadUsers = async () => {
    try {
      const response = await fetch('/api/users?limit=1000')
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setUsers(result.data)
        }
      }
    } catch (error) {
      console.error('Failed to load users:', error)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!formData.from_user_id || !formData.to_user_id) {
      toast.error('Please select both users')
      return
    }

    if (formData.from_user_id === formData.to_user_id) {
      toast.error('Users cannot be connected to themselves')
      return
    }

    try {
      const url = editingConnection ? `/api/connections/${editingConnection.id}` : '/api/connections'
      const method = editingConnection ? 'PUT' : 'POST'
      
      const payload = {
        from_user_id: formData.from_user_id,
        to_user_id: formData.to_user_id,
        relationship_type: formData.relationship_type,
        strength: formData.strength[0]
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          toast.success(editingConnection ? 'Connection updated successfully' : 'Connection created successfully')
          setIsDialogOpen(false)
          resetForm()
          loadConnections()
          if (onConnectionChange) onConnectionChange()
        } else {
          toast.error(result.error || 'Failed to save connection')
        }
      } else {
        toast.error('Failed to save connection')
      }
    } catch (error) {
      console.error('Failed to save connection:', error)
      toast.error('Failed to save connection')
    }
  }

  const handleEdit = (connection) => {
    setEditingConnection(connection)
    setFormData({
      from_user_id: connection.from_user_id,
      to_user_id: connection.to_user_id,
      relationship_type: connection.relationship_type,
      strength: [connection.strength]
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (connectionId) => {
    if (!confirm('Are you sure you want to delete this connection?')) {
      return
    }

    try {
      const response = await fetch(`/api/connections/${connectionId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          toast.success('Connection deleted successfully')
          loadConnections()
          if (onConnectionChange) onConnectionChange()
        } else {
          toast.error(result.error || 'Failed to delete connection')
        }
      } else {
        toast.error('Failed to delete connection')
      }
    } catch (error) {
      console.error('Failed to delete connection:', error)
      toast.error('Failed to delete connection')
    }
  }

  const resetForm = () => {
    setFormData({
      from_user_id: '',
      to_user_id: '',
      relationship_type: 'friend',
      strength: [5]
    })
    setEditingConnection(null)
  }

  const handleDialogClose = () => {
    setIsDialogOpen(false)
    resetForm()
  }

  const getRelationshipColor = (type) => {
    const colors = {
      friend: 'bg-blue-100 text-blue-800',
      family: 'bg-green-100 text-green-800',
      colleague: 'bg-purple-100 text-purple-800',
      acquaintance: 'bg-gray-100 text-gray-800',
      mentor: 'bg-orange-100 text-orange-800',
      follower: 'bg-pink-100 text-pink-800',
      business: 'bg-yellow-100 text-yellow-800'
    }
    return colors[type] || colors.friend
  }

  const getInitials = (name) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  }

  const getStrengthColor = (strength) => {
    if (strength >= 8) return 'text-green-600'
    if (strength >= 5) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getUserById = (id) => {
    return users.find(user => user.id === id)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Connection Management</h2>
          <p className="text-muted-foreground">Manage relationships between users in your network</p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setIsDialogOpen(true)} disabled={users.length < 2}>
              <Plus className="h-4 w-4 mr-2" />
              Add Connection
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingConnection ? 'Edit Connection' : 'Add New Connection'}</DialogTitle>
              <DialogDescription>
                {editingConnection ? 'Update connection details' : 'Create a new connection between users'}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="from_user">From User *</Label>
                  <Select value={formData.from_user_id} onValueChange={(value) => setFormData({ ...formData, from_user_id: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select first user" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.name} ({user.platform})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="to_user">To User *</Label>
                  <Select value={formData.to_user_id} onValueChange={(value) => setFormData({ ...formData, to_user_id: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select second user" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.filter(user => user.id !== formData.from_user_id).map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.name} ({user.platform})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="relationship_type">Relationship Type</Label>
                  <Select value={formData.relationship_type} onValueChange={(value) => setFormData({ ...formData, relationship_type: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select relationship type" />
                    </SelectTrigger>
                    <SelectContent>
                      {relationshipTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="strength">Connection Strength: {formData.strength[0]}</Label>
                  <Slider
                    value={formData.strength}
                    onValueChange={(value) => setFormData({ ...formData, strength: value })}
                    max={10}
                    min={1}
                    step={1}
                    className="mt-2"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Weak (1)</span>
                    <span>Strong (10)</span>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleDialogClose}>
                  Cancel
                </Button>
                <Button type="submit">
                  {editingConnection ? 'Update Connection' : 'Add Connection'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {users.length < 2 && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2 text-yellow-800">
              <Users className="h-5 w-5" />
              <span className="font-medium">You need at least 2 users to create connections</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Connections Table */}
      <Card>
        <CardHeader>
          <CardTitle>Connections</CardTitle>
          <CardDescription>
            {connections.length} connection{connections.length !== 1 ? 's' : ''} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : connections.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-4xl mb-4">🔗</div>
              <h3 className="text-lg font-semibold mb-2">No connections found</h3>
              <p className="text-muted-foreground mb-4">
                Start building your network by connecting users
              </p>
              {users.length >= 2 && (
                <Button onClick={() => setIsDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add First Connection
                </Button>
              )}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Connection</TableHead>
                    <TableHead>Relationship</TableHead>
                    <TableHead>Strength</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {connections.map((connection) => {
                    const fromUser = getUserById(connection.from_user_id)
                    const toUser = getUserById(connection.to_user_id)
                    
                    return (
                      <TableRow key={connection.id}>
                        <TableCell>
                          <div className="flex items-center space-x-3">
                            <div className="flex items-center space-x-2">
                              <Avatar className="h-8 w-8">
                                <AvatarFallback className="text-xs">
                                  {fromUser ? getInitials(fromUser.name) : '?'}
                                </AvatarFallback>
                              </Avatar>
                              <span className="font-medium">
                                {fromUser?.name || 'Unknown'}
                              </span>
                            </div>
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                            <div className="flex items-center space-x-2">
                              <Avatar className="h-8 w-8">
                                <AvatarFallback className="text-xs">
                                  {toUser ? getInitials(toUser.name) : '?'}
                                </AvatarFallback>
                              </Avatar>
                              <span className="font-medium">
                                {toUser?.name || 'Unknown'}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={getRelationshipColor(connection.relationship_type)}>
                            {relationshipTypes.find(t => t.value === connection.relationship_type)?.label || connection.relationship_type}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <span className={`font-medium ${getStrengthColor(connection.strength)}`}>
                              {connection.strength}/10
                            </span>
                            <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-gradient-to-r from-red-400 via-yellow-400 to-green-400 transition-all"
                                style={{ width: `${(connection.strength / 10) * 100}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {new Date(connection.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <Button variant="ghost" size="sm" onClick={() => handleEdit(connection)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDelete(connection.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-4">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious 
                          onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                          disabled={currentPage === 1}
                        />
                      </PaginationItem>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <PaginationItem key={page}>
                          <PaginationLink
                            onClick={() => setCurrentPage(page)}
                            isActive={currentPage === page}
                          >
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      ))}
                      <PaginationItem>
                        <PaginationNext
                          onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                          disabled={currentPage === totalPages}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
