// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract MedicalAuth {
    
    // Structure pour stocker les tentatives d'accès
    struct AccessAttempt {
        address userAddress;
        string did;
        uint256 timestamp;
        bool isAttack;
        string attackType; // "SQL_INJECTION", "XSS", "CSRF", "REPLAY", "NONE"
        string ipAddress;
    }
    
    // Mapping pour stocker les DIDs par adresse
    mapping(address => string) public userDIDs;
    
    // Array pour stocker toutes les tentatives
    AccessAttempt[] public accessAttempts;
    
    // Mapping pour compter les attaques par type
    mapping(string => uint256) public attackCounts;
    
    // Events
    event DIDRegistered(address indexed user, string did, uint256 timestamp);
    event AccessLogged(address indexed user, bool isAttack, string attackType, uint256 timestamp);
    event AttackDetected(address indexed user, string attackType, uint256 timestamp);
    
    // Enregistrer un DID
    function registerDID(string memory _did) public {
        require(bytes(_did).length > 0, "DID cannot be empty");
        userDIDs[msg.sender] = _did;
        emit DIDRegistered(msg.sender, _did, block.timestamp);
    }
    
    // Logger une tentative d'accès
    function logAccess(
        string memory _did,
        bool _isAttack,
        string memory _attackType,
        string memory _ipAddress
    ) public {
        AccessAttempt memory attempt = AccessAttempt({
            userAddress: msg.sender,
            did: _did,
            timestamp: block.timestamp,
            isAttack: _isAttack,
            attackType: _attackType,
            ipAddress: _ipAddress
        });
        
        accessAttempts.push(attempt);
        
        if (_isAttack) {
            attackCounts[_attackType]++;
            emit AttackDetected(msg.sender, _attackType, block.timestamp);
        }
        
        emit AccessLogged(msg.sender, _isAttack, _attackType, block.timestamp);
    }
    
    // Récupérer le DID d'un utilisateur
    function getDID(address _user) public view returns (string memory) {
        return userDIDs[_user];
    }
    
    // Récupérer le nombre total de tentatives
    function getTotalAttempts() public view returns (uint256) {
        return accessAttempts.length;
    }
    
    // Récupérer une tentative spécifique
    function getAccessAttempt(uint256 _index) public view returns (
        address userAddress,
        string memory did,
        uint256 timestamp,
        bool isAttack,
        string memory attackType,
        string memory ipAddress
    ) {
        require(_index < accessAttempts.length, "Index out of bounds");
        AccessAttempt memory attempt = accessAttempts[_index];
        return (
            attempt.userAddress,
            attempt.did,
            attempt.timestamp,
            attempt.isAttack,
            attempt.attackType,
            attempt.ipAddress
        );
    }
    
    // Récupérer les statistiques d'attaques
    function getAttackStats() public view returns (
        uint256 sqlInjection,
        uint256 xss,
        uint256 csrf,
        uint256 replay
    ) {
        return (
            attackCounts["SQL_INJECTION"],
            attackCounts["XSS"],
            attackCounts["CSRF"],
            attackCounts["REPLAY"]
        );
    }
}