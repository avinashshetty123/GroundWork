/**
 * Solidity smart contract for GroundWork task ledger.
 * Deploy on Ethereum Sepolia testnet.
 *
 * SPDX-License-Identifier: MIT
 */

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract GroundWorkTaskLedger {
    struct TaskRecord {
        string  taskId;
        string  title;
        string  descriptionHash;  // SHA-256 of description
        address creator;
        uint256 timestamp;
        bool    exists;
        string  status;           // mirrors backend status
    }

    mapping(string => TaskRecord) private tasks;
    string[] private taskIds;

    address public owner;

    event TaskRecorded(
        string  indexed taskId,
        address indexed creator,
        uint256         timestamp,
        string          status
    );

    event TaskStatusUpdated(
        string  indexed taskId,
        string          previousStatus,
        string          newStatus,
        address         updatedBy,
        uint256         timestamp
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /**
     * Record a new task on-chain.
     * Can be called by any authenticated address (supervisor/admin wallet).
     */
    function recordTask(
        string memory taskId,
        string memory title,
        string memory descriptionHash,
        uint256 timestamp
    ) external {
        require(!tasks[taskId].exists, "Task already recorded");
        require(bytes(taskId).length > 0, "Task ID required");
        require(bytes(title).length > 0, "Title required");

        tasks[taskId] = TaskRecord({
            taskId: taskId,
            title: title,
            descriptionHash: descriptionHash,
            creator: msg.sender,
            timestamp: timestamp == 0 ? block.timestamp : timestamp,
            exists: true,
            status: "CREATED"
        });

        taskIds.push(taskId);

        emit TaskRecorded(taskId, msg.sender, tasks[taskId].timestamp, "CREATED");
    }

    /**
     * Update the status of a recorded task.
     * Only the original creator or contract owner can update.
     */
    function updateTaskStatus(string memory taskId, string memory newStatus) external {
        require(tasks[taskId].exists, "Task not found");
        require(
            msg.sender == tasks[taskId].creator || msg.sender == owner,
            "Not authorized"
        );

        string memory previousStatus = tasks[taskId].status;
        tasks[taskId].status = newStatus;

        emit TaskStatusUpdated(taskId, previousStatus, newStatus, msg.sender, block.timestamp);
    }

    /**
     * Get task details by task ID.
     */
    function getTask(string memory taskId)
        external
        view
        returns (
            string memory title,
            string memory descriptionHash,
            address creator,
            uint256 timestamp,
            string memory status,
            bool exists
        )
    {
        TaskRecord storage t = tasks[taskId];
        return (t.title, t.descriptionHash, t.creator, t.timestamp, t.status, t.exists);
    }

    /**
     * Get total number of recorded tasks.
     */
    function getTaskCount() external view returns (uint256) {
        return taskIds.length;
    }

    /**
     * Get task ID at a specific index (for pagination).
     */
    function getTaskIdAt(uint256 index) external view returns (string memory) {
        require(index < taskIds.length, "Index out of bounds");
        return taskIds[index];
    }
}
